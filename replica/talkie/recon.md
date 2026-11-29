# Recon: Talkie (AI character chat) → our app "Wanas"

Source: the user's screenshots of the App Store page and the onboarding screen, plus the public listing.
Wanas has its own name, logo, characters and art. Only the kind of features and screen layout are matched.

## Screens
| # | Screen | Talkie | Wanas |
|---|--------|--------|-------|
| S01 | Onboarding | hero art, "Hi, Welcome", gender (Male/Female/Other), age chips, "Enter" disabled until chosen | same flow + name and OpenRouter key step |
| S02 | For You | full-screen vertical swipe of characters, greeting bubble, chat input, side actions | same: like, follow, chat, voice, share; Following / For You switch |
| S03 | Discover | featured banner, trending row, category chips, 2-column grid, search | same |
| S04 | Character profile | portrait, stats, intro, greeting, collectible cards | same; cards unlock after 5 / 15 / 30 messages |
| S05 | Chat | portrait background, narration in *asterisks*, voice, regenerate with ‹ 1/3 ›, rating, suggested replies, memories | same (voice = iOS system voices) |
| S06 | Create | portrait (AI generate or upload), name, gender, intro, personality, greeting, tags, voice | same + "Write it for me with AI" |
| S07 | Chats | list with unread badges | same; long press to delete |
| S08 | Me | created / liked / following | same + settings |
| S09 | Push messages | characters message you first | AI follow-up message scheduled as a local notification |

## Data model (local, one JSON state)
`me{name,gender,age}`, `settings{apiKey,model,autoVoice,pings}`, `custom[]` characters,
`follows[]`, `likes[]`, `chats{charId:{msgs[{role,alts[],alt,rate}],memory[],unread,followup,draft}}`.

## Not copied
Talkie's name, "t" mascot logo, characters, artwork, voices and paid features (gems, subscriptions).
