# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Coffee enthusiasts: people who try new coffee, remember the cups they liked, and buy beans when one stays with them. Coffee knowledge is not an entry requirement. The audience is not limited to a region; the map's coverage is (see Operating Context).

They show up in these moments:

1. Before going somewhere new for coffee.
2. When the bag at home runs out and the next one has to be chosen.
3. When trying to remember what that good coffee actually was.
4. When they want to see what other people are drinking and liked, and share their own cups.

## Product Purpose

ibeanthere is a map for remembering the cup you liked and finding the next coffee and the beans to take home, plus a community where people see and share each other's coffee logs.

The unit of value is a coffee you drank, not a place you saved. Success is being the thing that comes to mind in the moments above, and people coming back often to read, log and vote on cups. Frequent return is a goal, but it is earned by the content, not forced with notification spam or streak pressure.

## Positioning

Saving places is already won by Google Maps and Naver. ibeanthere records experiences: "I drank this here, liked it, bought the bag" is one log, with the bean optional. A cafe's bean list is derived only from public logs, and every listed cafe passes a hand-applied coffee-forward bar (it can name the roaster of what it pours, and coffee is the point of the visit). Badges reward coming back to a cafe, not arriving first.

## Operating Context

- Live at https://ibeanthere.app. The map currently covers Kitchener-Waterloo: 39 hand-verified coffee-forward cafes. Expansion beyond KW waits until KW is proven.
- Dropping a bean is an on-site check-in at a cafe. Logging a cup is separate; a purchase logged inside the shop passes a location check. Registering a cafe takes a Google Maps link and a 100m on-site check.
- Each cafe keeps a bean of its own that grows through five stages at 1, 3, 5, 10 and 15 drops; 3 drops make you a regular there. The feed marks a named public log as a returning customer from 2 drops.
- Users Feed (Community): all users read public logs with a photo or comment, sorted by latest or by this week's / this month's upvotes, with All and Following tabs. Upvotes are public; downvotes need a reason, stay hidden and never affect ranking. Reading needs no account; voting does.
- Logs can be public, private, or anonymous. Anonymous logs never reveal their author anywhere, including photo URLs.

## Capabilities and Constraints

- Bilingual: English is primary, Korean is fully supported (next-intl, en/ko). Copy must exist in both.
- Four themes (Morning Coffee, Dark Roast, Matcha Latte, Vanilla Latte) run on one token layer; contrast is a property of the system, not of each screen.
- Shared UI primitives (Button, Card, Badge, Modal, Tooltip) sit on Base UI behind the app's own prop API. Browser-native dialogs are not used; confirms and alerts go through the app's dialog and toast.
- Fonts are self-hosted (the CSP blocks font CDNs). Korean uses Hahmlet.
- Phone use is primary in the field; touch must work as well as mouse and keyboard.
- User photos are stored as uploaded (often 2 to 5MB); image weight is a known performance problem.
- Undecided: comments on logs, notifications, and other community features beyond the feed.

## Brand Commitments

- Name is written lowercase: ibeanthere.
- Logo: a cup ring that never closes, turning into a coffee bean crease, with a drop that doubles as the dot of the i. One drawing at every size, one flat colour: brand brown on light grounds, cream on dark. Lockups in `docs/brand/`.
- Core vocabulary: "drop a bean" for checking in at a cafe, "regular" for a cafe you keep coming back to. Upvote is 좋아요 in Korean; downvote is 별로예요.

## Evidence on Hand

- README.md: product reasoning, decisions with rejected alternatives, and measured results (spatial query 13.8ms to 0.36ms, muted text contrast raised to at least 4.5:1, 39 verified KW cafes).
- `docs/product/direction.md`: product direction and decision log (Korean).
- `docs/architecture/`: curation rules, privacy, account deletion, design language.
- No testimonials, user counts, press, or retention numbers exist. Do not invent them.

## Product Principles

1. The cup is the record. Logging stays one quick step; details like origin and process are optional.
2. Never expose more than the author chose to show. Private and anonymous mean private and anonymous everywhere.
3. Completeness over density. Every listed cafe earns its place by hand-checked evidence.
4. Reward coming back, not being first or being loud. Rankings use only signals people can see.
5. Return because it is worth it. Frequent use is welcome; manufactured urgency is not.

## Accessibility & Inclusion

WCAG 2.2 AA. Text contrast at least 4.5:1 in every theme. Dialogs trap and return focus and close on Escape. Toasts are announced to screen readers. Every interaction works by touch, mouse and keyboard.
