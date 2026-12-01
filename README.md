# Ludo
Static website, no build step. Open index.html, or deploy this folder on Vercel (Framework: Other).

- index.html: login, menu, setup (dice mode, rules, Continue game)
- game.js: board, rules, dice modes, bots, teams, sound, auto-save
- themes.css / theme.js: 4 themes, login page, Customize box (theme, board, colour, shape, size, sound, auto-save)

Login uses Supabase if SUPABASE_URL and SUPABASE_ANON_KEY are filled near the bottom of index.html, otherwise local demo mode.
Online rooms are not built yet. Dice-mode odds are in dieVal() in game.js.
