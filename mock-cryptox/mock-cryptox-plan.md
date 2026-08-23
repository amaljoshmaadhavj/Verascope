# Mock-CryptoX Implementation Plan
## 🎨 Design Analysis
**Brand Identity:**
- **Theme**: Light, modern, high-energy fintech
- **Primary Color**: #F75757 (coral red) - for alerts/important actions
- **Accent Color**: #4965D2 (blue) - for CTAs, links, primary text
- **Secondary**: #FCE8E8 (light pink) - for backgrounds/sections
- **Typography**: Inter (primary), system font stack fallback
- **Vibe**: Trustworthy crypto exchange, clean but energetic
## 🏗️ Architecture
```
mock-cryptox/
├── app/
│   ├── page.tsx                    # Landing page
│   ├── onboard/
│   │   └── page.tsx                # QR display + verification flow
│   ├── api/
│   │   └── verify/
│   │       └── route.ts            # VC + ZK verification endpoint
│   └── admin/
│       └── rings/
│           └── page.tsx            # Anomaly dashboard
├── components/
│   ├── ui/                         # Reusable UI components
│   │   ├── Button.tsx
│   │   ├── Card.tsx
│   │   ├── Badge.tsx
│   │   └── QRCode.tsx
│   ├── layout/
│   │   ├── Header.tsx
│   │   ├── Footer.tsx
│   │   └── Navbar.tsx
│   └── crypto/
│       ├── CryptoCard.tsx
│       └── PriceTicker.tsx
├── lib/
│   ├── api.ts                      # Backend client
│   ├── vc.ts                       # VC utilities
│   └── theme.ts                    # Design tokens
└── public/
    └── assets/
        └── logo.svg                # Custom CryptoX logo
```
## 📄 Page-by-Page Breakdown
### 1. Landing Page (`app/page.tsx`)
**Purpose**: First impression, establish trust, show "Verify Identity" CTA
**Components:**
- Hero section with headline: "India's Simplest Crypto Exchange"
- Subtext: "Start investing in 100+ cryptocurrencies"
- Primary CTA: "Create Account" (#4965D2)
- Secondary CTA: "Login" (#F0F2FB)
- Trust badges: "10M+ users", "₹10K+ cr volume"
- Crypto price ticker (mock data)
- Feature cards: "Instant KYC", "Zero fees", "Secure"
**Design Elements:**
- White background with #FCE8E8 accent sections
- Inter font, 72px H1, 36px H2
- 8px border radius on buttons
- Clean, spacious layout
### 2. Onboarding Page (`app/onboard/page.tsx`)
**Purpose**: QR display for mobile scan, verification result
**Components:**
- Header: "Complete Your KYC"
- Instructions: "Scan QR with Verascope app"
- Large QR code display (centered, prominent)
- Session ID display
- Status indicator: "Waiting for verification..."
- Success state: "✅ KYC Complete - Welcome to CryptoX!"
- Error state: "❌ Verification failed"
**Design Elements:**
- Clean, focused layout
- QR code with #4965D2 border
- Animated status indicator
- Success/error color coding (#F75757 for errors, green for success)
### 3. Verification API (`app/api/verify/route.ts`)
**Purpose**: Handle VC + ZK proof verification
**Flow:**
1. Receive `{vc, zkProof}` from mobile
2. Call backend `/vc/verify` to validate JWT-VC
3. Call backend `/zk/verify-proof` to validate ZK proof
4. Return `{onboarded: true, userId: "..."}`
5. Polling mechanism for real-time updates
### 4. Admin Dashboard (`app/admin/rings/page.tsx`)
**Purpose**: Visualize synthetic identity rings
**Components:**
- Force-directed graph (react-force-graph-2d)
- Node coloring: gray (legit), red (flagged)
- Tooltip on hover: device fp, IP, creation time
- Anomaly score display
- Filter controls
**Design Elements:**
- Dark theme for contrast
- Red glow on flagged nodes
- Clean data visualization
## 🎯 Implementation Strategy
### Phase 1: Foundation (30 min)
1. **Setup Next.js**
   ```bash
   npx create-next-app@latest mock-cryptox --typescript --tailwind --app
   cd mock-cryptox
   npm install did-jwt-vc did-resolver key-did-resolver react-force-graph-2d qrcode.react
   ```
2. **Design Tokens** (`lib/theme.ts`)
   - Export all colors from design.json
   - Create CSS custom properties
   - Define spacing scale
   - Set up typography tokens
3. **Base Components** (`components/ui/`)
   - Button (primary/secondary variants)
   - Card (with shadow, border radius)
   - Badge (status indicators)
   - QRCode (wrapper around qrcode.react)
### Phase 2: Landing Page (45 min)
1. **Layout Components**
   - Header with logo + nav
   - Footer with links
   - Responsive container
2. **Hero Section**
   - Large headline (72px Inter)
   - Subtext + CTAs
   - Trust badges row
3. **Feature Cards**
   - Grid layout
   - Icon + title + description
   - Hover effects
4. **Price Ticker**
   - Mock crypto data
   - Animated updates
   - Green/red price changes
### Phase 3: Onboarding Flow (45 min)
1. **QR Display Page**
   - Session generation
   - QR code rendering
   - Status polling
   - Success/error states
2. **API Integration**
   - POST handler for verification
   - Backend client (`lib/api.ts`)
   - Error handling
   - Loading states
3. **Real-time Updates**
   - Polling mechanism (every 2s)
   - WebSocket fallback (if time)
   - Smooth transitions
### Phase 4: Admin Dashboard (30 min)
1. **Graph Visualization**
   - Force-directed layout
   - Node/edge styling
   - Interactive tooltips
2. **Data Fetching**
   - Backend `/admin/rings` call
   - Transform to graph format
   - Error handling
3. **Polish**
   - Dark theme
   - Responsive design
   - Loading states
### Phase 5: Polish & Testing (30 min)
1. **Responsive Design**
   - Mobile breakpoints
   - Tablet optimization
   - Desktop enhancements
2. **Animations**
   - Page transitions
   - Button hover states
   - Loading spinners
   - Success/error animations
3. **Testing**
   - End-to-end flow
   - Error scenarios
   - Cross-browser testing
## 🎨 Design Decisions
**Why This Approach:**
1. **Matches CoinDCX aesthetic**: Light theme, Inter font, blue CTAs
2. **Demo-ready**: Clean, professional, trustworthy
3. **Fast to build**: Component-based, Tailwind for styling
4. **Flexible**: Easy to adapt for mock bank later
5. **Accessible**: High contrast, clear CTAs
**Key Differentiators:**
- Custom CryptoX branding (not CoinDCX)
- Simplified for demo (fewer pages, focused flow)
- Real-time verification status
- Visual anomaly dashboard
## ⚠️ Important Notes
1. **Branding**: Create custom logo (SVG) - don't use CoinDCX assets
2. **Colors**: Use #4965D2 for primary CTAs, #F75757 for alerts
3. **Typography**: Inter font, 72px headlines, 14px body
4. **Spacing**: 4px base unit, 8px button radius
5. **Performance**: Optimize images, lazy load components
## 📦 Dependencies
```json
{
  "dependencies": {
    "next": "14.x",
    "react": "^18.x",
    "react-dom": "^18.x",
    "did-jwt-vc": "^latest",
    "did-resolver": "^latest",
    "key-did-resolver": "^latest",
    "react-force-graph-2d": "^latest",
    "qrcode.react": "^latest",
    "lucide-react": "^latest"
  },
  "devDependencies": {
    "typescript": "^5.x",
    "tailwindcss": "^3.x",
    "@types/node": "^20.x"
  }
}
```
## ✅ Success Criteria
- [ ] Landing page matches CoinDCX aesthetic
- [ ] QR code displays correctly on onboarding page
- [ ] Verification API integrates with backend
- [ ] Admin dashboard shows anomaly graph
- [ ] Responsive on mobile/tablet/desktop
- [ ] End-to-end flow works (phone → QR → verification)
- [ ] No CoinDCX branding visible
- [ ] Demo-ready in 3 hours