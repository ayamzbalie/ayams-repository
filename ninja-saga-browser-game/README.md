# Ninja Saga Browser Game

A browser-based, turn-based ninja RPG inspired by the mechanics and feel of classic Ninja Saga, built with original HTML/CSS/JavaScript and hand-drawn SVG visuals. No Flash, no copied game assets, nothing to install.

## Play

Open `index.html` in any modern browser, or enable GitHub Pages for this repository (Settings → Pages → Deploy from branch `main`, root folder) to play it online.

Live versions: https://ayamzbalie.github.io/ninja-saga-browser-game/ and https://muse.ai/s/ninja-saga-browser-game-qr7ewixkgxrxe4/LLNVucjLypuAl386ggl_Inz4i2Iag99AGpTmKxW_sBE

## Features

- Character creation: name, gender, hair/outfit colors, and a starting element (Fire, Water, Wind, Earth, Lightning)
- Village hub: Mission Room, Academy, Shop, Recruit (up to 2 NPC allies), and Character Profile with elemental stat allocation
  - Fire = attack damage, Wind = dodge + agility, Lightning = critical chance, Earth = HP, Water = CP
- Side-view turn-based battles with HP/CP bars, an agility-driven ATB bar, and classic actions: Attack, Ninjutsu, Charge, Healing Scroll, Run
- 15 jutsu across 5 elements with CP costs, cooldowns, and status effects (Burn, Bleed, Stun, Heal, Shield), equip up to 8
- Shop weapons and costumes that visibly change your character
- 6 tiered missions (Grade D–A) including a boss mission, with EXP/Gold rewards and leveling
- Layered cel-shaded chibi characters, sakura/pagoda arena, particle jutsu effects, floating combat text, and retro Web Audio sound effects
- Chunin Exam: 3 sequential stages (Forest of Death, Scroll Capture, solo final duel) — pass to earn the CHUNIN rank and bonus Talent points
- Pet system: starter pet Mochi plus adoptable Kitsu, Kame, and Raiju; your pet stands in the village, fights beside you in the arena with its own HP panel, ATB icon, turns, skills, and level/EXP
- Talent tree with 3 branches (1 point per level, free respec) and 2 Secret Jutsu (Nine-Shuriken Storm AoE and Ancient Dragon Seal)
- 1x/2x battle speed toggle that speeds up ATB and animations, saved with your progress
- Progress auto-saves to `localStorage`, with a save-code backup for moving between devices

## Tech

Single self-contained `index.html` — vanilla HTML/CSS/JS, inline SVG art, Web Audio API. No build step and no dependencies.

## Note

Fan-made tribute project. Ninja Saga is a work of Emagist Entertainment Limited; this project uses original code and artwork and is not affiliated with Emagist or Facebook.
