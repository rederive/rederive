// What is wrong with a typed oracle file's hashes: the file against its own vectors, and the contract's declaration against them.
export function oracleFindings(fileSha, vectorsSha, declared) {
  const out = [];
  if (vectorsSha !== fileSha) out.push({ tier: 'error', code: 'E_ORACLE_FILE_SHA', where: 'oracle', msg: `file says ${fileSha.slice(0, 12)}, vectors hash ${vectorsSha.slice(0, 12)}` });
  if (declared === null) out.push({ tier: 'warn', code: 'W_ORACLE_UNDECLARED', where: 'primary', msg: '' });
  else if (declared !== vectorsSha) out.push({ tier: 'error', code: 'E_ORACLE_DECLARED_SHA', where: 'primary', msg: `declares ${declared.slice(0, 12)}, vectors hash ${vectorsSha.slice(0, 12)}` });
  return out;
}
