# INTVL Fitness App - Design Guidelines

## Design Approach
**Reference-Based Approach**: Inspired by modern fitness apps like Strava, Nike Run Club, and Zombies, Run! - combining gamification elements with clean data visualization and territory conquest mechanics.

## Core Visual Identity

**Color Palette**
- Primary Background: Near-black (#05050a)
- Accent: Neon green or neon yellow for primary actions and highlights
- Territory Colors: Green (user's tiles), Red/Blue (competitors), Gray (unclaimed)
- Text: White/light gray for primary content, muted for secondary

**Typography**
- Headings: Bold, large sizes for metric numbers (distance, pace, time)
- Body: Clean, readable sans-serif
- Data Display: Tabular/monospaced feel for stats and leaderboards

## Layout System

**Mobile-First Structure**
- Spacing: Tailwind units of 2, 4, 6, and 8 for consistent rhythm
- Bottom Navigation: Fixed nav bar with 5 icons (Home, Run, Map, Leaderboard, Profile)
- Full-screen pages optimized for mobile viewport (375px base)

## Component Library

**Navigation**
- Bottom tab bar with icon-only navigation, active state with neon accent
- No top header on main screens to maximize content area

**Cards & Containers**
- Rounded corners (rounded-lg to rounded-xl)
- Subtle shadows and gradient overlays
- Dark background with slight transparency for depth

**Buttons**
- Primary: Large, rounded-full with neon background
- Secondary: Outlined with neon border
- Action buttons on Run screen: Circular, icon-based

**Data Display**
- Large metric cards with big numbers (distance, tiles, area)
- Comparison cards showing yesterday vs today stats
- Leaderboard rows with rank badge, user info, and stats
- Run history cards with route preview thumbnail

**Map Components**
- Full-screen Leaflet map with colored tile overlays
- Floating controls/legend over map
- Popup cards for tile details on click

## Page-Specific Layouts

**Onboarding**
- Full-screen hero with runner action image
- Centered headline and CTA
- Single primary button: "Start Journey"
- Bottom link for existing users

**Home Dashboard**
- Greeting header with user name
- Yesterday vs Today comparison card (2-column metrics)
- Summary stats in 3-column grid (distance, tiles, area)
- Featured challenge card with progress bar
- Local leaderboard preview (top 3-5 players)
- Prominent "Start Run" CTA

**Live Run Tracking**
- Top section: Large timer display (hh:mm:ss)
- Metrics row: 3-column grid (Distance, Calories, Pace)
- Center: Leaflet map showing route polyline and current position
- Bottom controls: Start/Pause/Resume/Finish buttons
- Demo mode toggle if GPS unavailable

**Territory Map**
- Full-screen map with colored tile overlays
- Floating legend showing color meanings
- Tile click reveals popup with owner name, capture date, area

**Leaderboard**
- Tab navigation: Global, Local, Monthly
- Ranked list with alternating row background
- Each row: Rank number (badge style), user name + city, tile count, area, total distance

**Profile**
- User info section: Name, email, city, country
- Stats grid: 3 large metric cards
- Recent runs list with mini route preview and summary data
- Logout button at bottom

## Animations
- Minimal, performance-focused
- Smooth map panning and tile color transitions
- Button press feedback
- Route polyline drawing during run (if performant)

## Images
**Hero Image**: Onboarding page requires a dynamic runner/fitness action shot as full-screen background with dark overlay for text readability

**Map Tiles**: Rendered programmatically via Leaflet with OpenStreetMap base layer

**Profile/Leaderboard**: Optional user avatars (can use initials as fallback)

## Accessibility
- High contrast between neon accents and dark background
- Touch targets minimum 44x44px for mobile
- Clear visual feedback for all interactive elements
- Readable font sizes (16px minimum for body text)