const fs = require('fs');
let content = fs.readFileSync('/Users/gauthamkrishna/Projects/verifyX-ai/mock-cryptox/app/verify-age/page.tsx', 'utf8');

content = content.replace(
  /const data = await res\.json\(\);\n      setSessionId\(data\.sessionId\);\n      setStatus\("pending"\);\n      addLog\(\`Session active\. Waiting for ZK Proof from mobile device\.\.\. \(ID: \$\{data\.sessionId\.slice\(0, 8\)\}\.\.\.\)\`, "system"\);/g,
  `const data = await res.json();
      if (!res.ok || !data.sessionId) {
        throw new Error(data.detail || data.error || "Failed to retrieve sessionId from backend");
      }
      setSessionId(data.sessionId);
      setStatus("pending");
      addLog(\`Session active. Waiting for ZK Proof from mobile device... (ID: \${data.sessionId.slice(0, 8)}...)\`, "system");`
);

fs.writeFileSync('/Users/gauthamkrishna/Projects/verifyX-ai/mock-cryptox/app/verify-age/page.tsx', content);
