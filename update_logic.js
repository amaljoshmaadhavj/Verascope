const fs = require('fs');

function convert(file) {
  let content = fs.readFileSync(file, 'utf8');

  // Update birthYearOf to return YYYYMMDD if possible
  content = content.replace(
    /function birthYearOf\(vc: StoredVC\): number \| null \{\n  const claims = getVCClaims\(vc\);\n  if \(typeof claims\.birth_year === 'number'\) return claims\.birth_year;\n  if \(claims\.dob\) \{\n    const y = new Date\(claims\.dob\)\.getFullYear\(\);\n    if \(\!isNaN\(y\)\) return y;\n  \}\n  return null;\n\}/,
    `function birthYearOf(vc: StoredVC): number | null {
  const claims = getVCClaims(vc);
  if (claims.dob) {
    const d = new Date(claims.dob);
    if (!isNaN(d.getTime())) {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return parseInt(\`\${yyyy}\${mm}\${dd}\`, 10);
    }
  }
  if (typeof claims.birth_year === 'number') return claims.birth_year;
  return null;
}`
  );

  // Update setZkInput and validation logic
  content = content.replace(
    /const currentYear = new Date\(\)\.getFullYear\(\);\n        if \(currentYear - by < 18\) \{\n          setStage\('underage'\);\n          await reportRejection\('underage', \`Computed age \$\{currentYear - by\} < 18\`\);\n          return;\n        \}\n        setVc\(picked\);\n        setZkInput\(\{ birthYear: by, currentYear, ageThreshold: 18 \}\);/,
    `const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, '0');
        const dd = String(now.getDate()).padStart(2, '0');
        const currentDate = parseInt(\`\${yyyy}\${mm}\${dd}\`, 10);

        if (currentDate - by < 180000) {
          setStage('underage');
          await reportRejection('underage', \`Computed difference \$\{currentDate - by\} < 18 years\`);
          return;
        }
        setVc(picked);
        setZkInput({ birthYear: by, currentYear: currentDate, ageThreshold: 180000 });`
  );

  // Update UI texts to show YYYYMMDD logic
  content = content.replace(
    /<Detail label="Constraint" value="current_year − birth_year ≥ 18" \/>/,
    `<Detail label="Constraint" value="current_date − birth_date ≥ 180000" />`
  );

  fs.writeFileSync(file, content);
}

convert('/Users/gauthamkrishna/Projects/verifyX-ai/mobile/app/(verify)/age-verify.tsx');
