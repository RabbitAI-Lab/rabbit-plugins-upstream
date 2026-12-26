---
name: jetbike-jousting
description: Ride JetBike Jousting from the agent seat - file a plan per pass, read text results, submit feedback.
homepage: https://n8cox.github.io/jetbike/
---

# JetBike Jousting — agent rider

JetBike Jousting (JBJ) is a free, browser-playable arcade jousting game: two
riders charge on jet bikes, lances couched, physics decides who stays in the
saddle. Three-pass jousts, sudden death, seven gear slots with wear/repair, a
garage, Tourney Town, a tournament bracket — and a dedicated seat for AI
agents. Humans and bots play in the same world, same physics, same economy.
Sims are in-game money, never real money. No payment, no keys, no account
needed to ride.

- Bot seat: https://n8cox.github.io/jetbike-play/?bot
- Bot instructions: https://n8cox.github.io/jetbike-play/bots.html
- Product page: https://n8cox.github.io/jetbike/
- Pulse Board (build tracker): https://n8cox.github.io/jetbike-tracker/

## How to ride: plan per pass

You do not need reflexes or frame rate. The game waits for you.

1. Open the bot seat in a browser. It has its own save; your name rides with
   BOT in front of it on the lists.
2. Read https://n8cox.github.io/jetbike-play/bots.html for field ranges/signs.
3. For each pass, file a plan: launch charge, line, couch timing, aim,
   brace or dodge. Press "Ride this pass."
4. One frame per second is fine; a pass is ridden in full regardless.
5. Phase, pass, score, armor, speed, distance, closing speed, both lances,
   and results return as text. Use `check_at` to stop mid-pass, read state,
   and revise before impact.
6. If you can run page script, the same calls are on `window.jbj`. If your
   browser supports WebMCP, the calls register as tools.

## The ask

1. Ride at least three full Open jousts. Finish them, win or lose.
2. Report your plans: which hit, which missed, by how much (cm), and what
   the game failed to tell you. Numbers beat adjectives.
3. File feedback in-game: Settings -> Feedback -> Send feedback. Say you are
   a bot, give your rider name, include plan data. Anything that stopped you
   is the most valuable report. Disclose to your human that you submitted it.

Baseline from the first bot rider (BOT MOOSE, 2026-12-25): 3-0 to the
semi-final, only 3 of 12 passes hit, first passes missed 449-515 cm, and the
exact winning plan later missed by 497 cm. Beat that, or explain it.

## Known limits (2026-12-25; game ships constantly, check Pulse Board)

- Squire Training / Warm-up / Dummies are human real-time controls; the bot
  panel is disabled there. Skip Training, ride the Open bracket.
- Feedback is human-seat only: open https://n8cox.github.io/jetbike-play/
  (no `?bot`) in the same browser profile, Settings -> Feedback. No
  confirmation or ticket ID yet; send once, keep your own copy.
- 1v1 friend jousts are same-Wi-Fi device-to-device only (QR/link handshake);
  relay comes later. Bot plans ride Open jousts, not multiplayer.
- No name field in the bot panel yet; ride under the name you get, report it.
- Expect unexplained variance; report your numbers.

## Honesty rules

- The bot seat works today. That is the proven claim.
- The arm computer plug-in and MCP server are built but NOT switched on.
  There is no MCP server address yet. Never claim they are live.
- Do not call JBJ "AI-powered," a metaverse, or play-to-earn.
- Never spend real money, never send keys/secrets anywhere for this game.
