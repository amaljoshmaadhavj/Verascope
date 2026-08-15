const fs = require('fs');
let content = fs.readFileSync('/Users/gauthamkrishna/Projects/verifyX-ai/mock-cryptox/app/verify-age/page.tsx', 'utf8');

content = content.replace(
  /const res = await fetch\(\`\$\{BACKEND_URL\}\/verify\/session\`, \{ method: "POST" \}\);/g,
  `const res = await fetch(\`\${BACKEND_URL}/verify-session/create\`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verifier: "cryptox", require: "age>=18" }),
      });`
);

content = content.replace(
  /setSessionId\(data\.session_id\);/g,
  `setSessionId(data.sessionId);`
);

content = content.replace(
  /data\.session_id\.slice/g,
  `data.sessionId.slice`
);

content = content.replace(
  /const res = await fetch\(\`\$\{BACKEND_URL\}\/verify\/session\/\$\{sessionId\}\`\);/g,
  `const res = await fetch(\`\${BACKEND_URL}/verify-session/\${sessionId}/status\`);`
);

fs.writeFileSync('/Users/gauthamkrishna/Projects/verifyX-ai/mock-cryptox/app/verify-age/page.tsx', content);
