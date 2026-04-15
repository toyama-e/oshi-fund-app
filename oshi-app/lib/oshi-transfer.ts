import { sunabarFetch, getSpAccountBalance } from "./sunabar";

interface SpAccount {
  accountId: string;
  spAccountName: string;
  odBalance: string;
}

export async function executeDevilTransfer() {
  const now = new Date();
  const TODAY = now.toLocaleDateString("sv-SE"); // "YYYY-MM-DD" 形式で取得

  // --- 環境変数から口座情報を取得 ---
  const oshiAccountId = process.env.OSHI_ACCOUNT_ID!; // 振替元（子口座）
  const parentAccountId = process.env.PARENT_ACCOUNT_ID!; // 振替先（親口座）
  const beneficiaryBankCode = process.env.BENEFICIARY_BANK_CODE!; // 振込先銀行コード
  const beneficiaryBranchCode = process.env.BENEFICIARY_BRANCH_CODE!; // 振込先支店コード
  const beneficiaryAccountNumber = process.env.BENEFICIARY_ACCOUNT_NUMBER!; // 振込先口座番号
  const beneficiaryName = process.env.BENEFICIARY_NAME!; // 振込先口座名義

  // 最新の残高を取得
  const balances = (await getSpAccountBalance() as unknown) as SpAccount[];
  const oshiAccount = balances.find((acc) => acc.accountId === oshiAccountId);
  const amount = oshiAccount ? parseInt(oshiAccount.odBalance, 10) : 0;

  if (amount <= 0) throw new Error("捧げる想い（残高）がありません。");

  // --- IDの徹底修正 ---
  // A. 親口座IDから「0」を抜いて、振替用の本来のIDに戻す
  // SP30210012188 -> 30210011594　 
  const originalParentId = parentAccountId.replace("SP", "");
  const restoredParentId = originalParentId.slice(0, 3) + originalParentId.slice(4);
  const parentSpId = `SP${restoredParentId}`; // SP30210011594
  console.log("parentSpId", parentSpId);
  console.log("restoredParentId", restoredParentId);
  console.log("originalParentId", originalParentId);
  console.log("parentAccountId", parentAccountId);
  console.log("oshiAccountId", oshiAccountId);
  console.log("amount", amount);
  console.log("TODAY", TODAY);
  console.log("beneficiaryBankCode", beneficiaryBankCode);
  console.log("beneficiaryBranchCode", beneficiaryBranchCode);
  console.log("beneficiaryAccountNumber", beneficiaryAccountNumber);
  console.log("beneficiaryName", beneficiaryName);

  // B. 振込用の「0入り12桁」を作成
  const formattedParentIdForRequest =process.env.REQUEST_ACCOUNT_ID!

  console.log("--- 悪魔の献上シークエンス開始 ---");
  console.log("Step 1 (振替) 入金先:", parentSpId);

  // --- 振替 (子 -> 親) ---
  await sunabarFetch("/transfer/spaccounts-transfer", {
    method: "POST",
    body: JSON.stringify({
      depositSpAccountId: parentAccountId,
      debitSpAccountId: oshiAccountId,
      currencyCode: "JPY",
      paymentAmount: amount,
    }),
  });

  console.log("子 -> 親 成功！ (振込) 使用ID:", formattedParentIdForRequest);

  // --- 振込 (親 -> 事務所) ---
  const result = await sunabarFetch("/transfer/request", {
    method: "POST",
    body: JSON.stringify({
      accountId: formattedParentIdForRequest,
      transferDesignatedDate: TODAY,
      transferDateHolidayCode: "1",
      totalCount: "1",
      totalAmount: String(amount),
      transfers: [
        {
          itemId: "1",
          transferAmount: String(amount),
          beneficiaryBankCode: beneficiaryBankCode,
          beneficiaryBranchCode: beneficiaryBranchCode,
          accountTypeCode: "1",
          accountNumber: beneficiaryAccountNumber,
          beneficiaryName: beneficiaryName,
        },
      ],
    }),
  });

  console.log("振込レスポンス:", JSON.stringify(result)); // ← 追加
  return result;
}