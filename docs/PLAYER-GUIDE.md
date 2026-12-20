# Player guide

## Connect

1. Run `Tabletop-Player-Setup-<version>.exe` (no admin rights needed), choose where to install it and click **Install**, or unzip `Tabletop-Player-<version>-Windows.zip` anywhere and run **Tabletop Player.exe**.
   The first time, Windows says "Windows protected your PC": click **More info → Run anyway**.
2. Type the **server address** your DM gives you and **your name**, then click **Connect**. On the DM's network that looks like `192.168.1.20:3000`; from somewhere else it's the DM's internet address, like `41.10.20.30:3000`.
3. If the table has a passcode, the app asks for it: your DM can tell you it. The app remembers it for next time.
4. Use the **same name every session**. Your DM gives your token to that name, and your quick rolls are saved under it.

![Connect screen](images/player-connect.jpg)

**This guide as a PDF:** **Help → Download the player guide (PDF)…** in Tabletop Player saves it wherever you like.

The app remembers the address and your name. **Table → Disconnect** (Ctrl+D) goes back to this screen.

**Updates:** when there's a new version the app says so; click **Update now** and it downloads and installs itself (or use **Help → Check for updates…**). New features of the table itself come from the DM's PC, so you get those as soon as your DM updates.

**"Couldn't reach the table"** means one of these: the address is wrong, the DM hasn't started Tabletop DM, the DM's firewall is blocking it, or, if you're on the DM's network, the DM's address has changed. From somewhere else, check you have the DM's internet address (they see it at the top right as **🌐 Online**).

## Play

- **Move your token** by dragging it. You can only move tokens the DM has given you. Scroll to zoom, right-drag to pan, Home fits the map to the screen.
- **Roll dice** with the buttons on the right, or type a roll like `1d20+5`, `2d6+3` or `4d6kh3` and press Roll.
- **Quick rolls** (only until you bring in your character from D&D Beyond, which has every roll in My character): add your attacks, saves and skills once under "My quick rolls" (e.g. name `Longsword hit`, roll `1d20+5`), copying the bonuses from your D&D Beyond sheet. Then click to roll. **Shift-click** for advantage, **Alt-click** for disadvantage.
- **Roll privately** sends the result only to the DM.
- **Your dice roll on screen** for everyone to see. **My dice…** (under the dice buttons) picks their look, or uses a picture of your own. The DM's rolls stay secret.
- **Spells:** with the **Spell** tool, pick an effect (fire, lightning, cold…) before placing a template and it goes off for everyone. Select one of yours and click **Cast** to set it off again.
- **Sound:** you hear the map from where your character stands: torches, water, doors, footsteps and blows. Under **🔊**, **Map sounds** sets how loud the torches, fires, water and lava are (0 turns them off), and **Effects** the dice, doors, blows and footsteps.

## Your character from D&D Beyond

1. On D&D Beyond, open your character and make it public: **Manage → Character Settings → Character Privacy → Public**.
2. Click **Share** on your character sheet and copy the link.
3. In Tabletop, paste it under **My character** and click **Bring in**.

You get your portrait, hit points, AC, speed, initiative and darkvision, and a button for every roll on your sheet: attacks (to hit and damage), ability checks, saving throws and skills. Shift-click rolls with advantage, Alt-click with disadvantage.

- **📍 Put my token on the map** places your token at the map's entrance, where the party arrives (or in the middle of your view if the DM hasn't set one). Click it again on another map to bring your character there, or after an update to refresh your token.
- **Spells:** your slots are pips (click to tick one off or back). Click a spell to open it: **Cast** spends a slot (pick a higher one to upcast), **As a ritual** spends none, and the buttons roll its attack, damage or healing. **◎ Area** gets its template ready to drag onto the map. **☾ Short rest** and **⛺ Long rest** bring slots (and on a long rest, hit points) back.
- **Healing, damage and protection go straight onto the map:** **Cast** a spell like Cure Wounds, Healing Word, Fireball or False Life, then click the tokens it's for (they get a dashed ring, and their names show in the bar at the bottom). **Me** adds your own token; **Designated area** adds every token inside the area you placed. Click **Apply**: the slot is spent, the dice roll for everyone, and hit points change at once. Attack spells roll against each target's AC, save spells make each target save (half damage where the spell says so). `Esc` or **Cancel** stops without spending anything.
- **Spells with an area** (Fireball, Burning Hands, Spike Growth, Web…): **Cast** first asks you to place the area, already at the spell's size. Click where its centre goes (a cone or line: drag the way it points from your token). Everyone inside is picked for you; click a token to add or drop one, then **Apply**. `Esc` cancels and nothing is spent.
- **Areas that stay** (Spike Growth, Web, Moonbeam, Cloud of Daggers…) don't hurt anyone the moment they appear: they work on creatures that move in or start their turn there. Most can't be moved once cast (ask the DM if it landed in the wrong place). Moonbeam moves with your action and Flaming Sphere with your bonus action: in a fight, drag it on your own turn, once.
- **Darts, rays and beams** (Magic Missile, Scorching Ray, Eldritch Blast): click a token once for every dart or ray you send at it, Shift+click to take one back.
- **Spells with conditions** (Hold Person, Bless, Bane, Faerie Fire, Web…) put the condition on each target that fails its save. If you're concentrating and get hurt, Tabletop rolls your concentration save for you; if it fails, or you cast another concentration spell, the spell's conditions come off.
- **When a spell holds you** (Hold Person, Web…), your token shows which spell and how it ends. End-of-turn saves roll for you when the DM moves the turn on; for Web or Entangle, click **🪢 Try to break free** on your token when you use your action for it.
- **Attack with a weapon:** **🎯** next to it under Attacks, then click the target. Advantage, AC, critical hits, Bless, Hex and Hunter's Mark are worked out for you.
- **Spells that pick a damage type** (Chromatic Orb, Dragon's Breath) ask for it in the bar. Protections like Shield, Mage Armor, Stoneskin or Death Ward change your AC and damage as they should.
- **Features that make a creature save** (Stunning Strike, Turn Undead…) are listed with their DC: click **🎯**, click the target, then **Apply**. **Grapple**, **Shove prone** and **Shove away** work the same way, but roll your Athletics against the target's Athletics or Acrobatics.
- **Divine Smite** (paladins) is listed with your spells: after a melee hit, cast it on the target and pick the slot.
- **Active effects** at the top of My character lists what's on you right now (Blessed, Restrained, Poisoned…), what put it there and how it ends. If you're concentrating, **Stop concentrating** (click it twice) ends the spell. Hovering over a token on the map also shows its conditions.
- **Your saving throws roll for you**, with Bless, Bane, Exhaustion, your Advantages from D&D Beyond, a paladin's aura nearby, and conditions that change them. At 0 hit points your death saves roll at the start of your turn. Getting hit while you're down is a failed death save, but only one a round however many hits land (two if one is a critical hit).
- **Class features** such as Lay on Hands, Second Wind, Channel Divinity or Bardic Inspiration sit under **Class features**: click a pip to use one. **💛 Heal…** for Lay on Hands lets you pick who and how many hit points from your pool.
- **Coins and inventory** show your money, what you carry (and in which bag) and your spells by level.
- **↻ Update from D&D Beyond** after you level up, spend gold or change gear.
- Hit points you lose at the table stay at the table: they don't go back to D&D Beyond.

## What you'll see

- **A new map:** when the DM moves the party, your character arrives at the map's entrance and your screen opens there.
- **Your turn:** in combat, a banner says whose turn it is, and a big one with a chime says when it's yours.
- **Places you've been** stay on your map in faded grey while your character can't see them; what you see by **darkvision** in the dark is in black and white.
- **Chests:** click one with the **Door** tool to open it.
- **Handouts** the DM shows fill your screen; click to close, and find them again under **Handouts**.

## Arranging the side panels

Every panel on the right (My character, Party, Dice, Initiative, your quick rolls, chat and the rest) can float over the map. Hover over a panel's title to see two small buttons:

- **⧉** pops it out into its own window. Drag the window by its title bar and resize it from the bottom-right corner.
- **⇲** puts it back in the sidebar, where it was. You can also drag the window's title bar onto the sidebar, and it docks wherever you let go.
- **⠿** (drag it) moves a panel up or down the sidebar.
- **✕** hides a panel completely, docked or floating. **🗂 Panels**, on the bar to the left of the map, shows how many are hidden: click it and tick a panel to bring it back, or **Show them all**.

The **🗂 Panels** list also says when the panels that come and go show up (Selected token when you've clicked a token, say). **👁** next to one shows you where it is.

A floating panel only shows when it has something to show: the initiative during a fight, the selected token when one is selected. The layout is remembered on this PC. **View → Put all panels back in the sidebar** resets it, hidden ones included.

## Table tools

The bar on the left of the map:

- **Move** (`V`): drag your token. While dragging, it shows how far you've moved, and everyone sees it. Press `Space` mid-drag to go round a corner.
- **Ruler** (`R`): drag to measure in feet; `Space` adds a corner. Everyone sees your ruler.
- **Spell** (`T`): spell templates. Pick cone, sphere, cube, line or cylinder in the bar at the bottom. A cone or line starts at your token: drag the way it points (hold **Shift** to start it somewhere else). For the others, drag from where the spell starts (or type the size and click). The squares it hits are shaded. Click one of yours to move it, drag its dot to aim or resize it, `Del` removes it. **Clear mine** removes all yours.
- **Door** (`D`): click a door you can see to open or close it.
- **Ping** (`P`): click to flash a spot for everyone ("over here!"). `Alt`+click pings with any tool. A ping somewhere off your screen flashes a dotted line towards it, with a **📍 View ping** button that takes you there. With the Ping tool on, the slider at the bottom of the map sets how long your pings stay on everyone's screen, from 1 to 10 seconds; Tabletop remembers it.

`Esc` goes back to Move.

## Talking

- **Chat:** type in the box at the bottom right and press Enter. A speech bubble shows over your token.
- **Whisper:** pick someone under **To** (or the DM), or type `/w Bob let's sneak round the back`. Only they and the DM see it.
- `/r 1d20+5` rolls from the chat box.
- **Your character sheet:** click your token and paste your D&D Beyond character link. Then double-click your token (or 📜 Sheet) to open it.

## Protect your name

Click **Playing as …** at the top right and set a PIN (4 to 8 digits). Then nobody else can join as you. The app remembers your PIN; if you forget it, ask the DM to reset it.

## Seeing in the dark

When the DM turns vision on, you see only what your character can see: walls and closed doors block your view, and in a dark dungeon you see only what's lit. Click your token to set its **Light** (light a torch!) and **Darkvision** (if your character has it; it's on your D&D Beyond sheet). Open doors with the Door tool to see through them.

## Sound

The DM can play music and ambience (rain, a crackling fire, a tavern band) for the whole table. Click **🔊** at the top right to see what's playing and to set your own volume: everything, music and ambience separately, or **Mute**.

When the DM sets the weather (rain, snow, fog…) you'll see it over the map. If the moving weather bothers you, untick **Show moving weather** under **🔊**. If the map runs slowly on your PC, set **Map look** there to **Lit, nothing moving**, or **Classic**.

## Notes

Keep track of who's who: the **Notes** panel holds the names, places, things and quests worth remembering, for this campaign.
- Click **+ Note**, give it a title (*Lord Varrick*, *The old mill*), pick a kind, and write what you learned.
- **Share with the party** (ticked to start with) puts it in everyone's Notes, and anyone can add to it with **Edit**. Untick it to keep the note just for you: nobody else sees it, not even the DM.
- Use the chips (👤 People, 📍 Places…) or the search box to find a note again. Click one to read all of it.
- When someone adds or changes a shared note, you get a short message saying so.

Your DM may run more than one campaign; the one you're in shows at the top of your screen. Each keeps its own notes, so your notes from one game don't clutter another.

## Handouts

When the DM shows you a handout (a letter, a picture, a clue), it pops up on your screen. It stays under **Handouts** on the right; click it to read it again.

## In combat

- The **Initiative** list appears at the top right when the DM starts a fight. Click **🎲** next to your name to roll initiative, or type your score.
- Whose turn it is glows gold on the map and is highlighted in the list.
- **Click your token** to open your character's box: set your HP and max HP, temporary HP and initiative bonus, type an amount and press **Damage** or **Heal**, and toggle conditions like Concentrating or Prone.

- **Attack a target:** click **🎯** next to a weapon in My character, then the target. Tabletop rolls against its AC and takes the damage off. Cast spells with **Cast** and click the targets.
- **Actions:** select your token for **🛡 Dodge**, **🏃 Disengage**, **🤝 Help**, **🫥 Hide**, **💨 Dash** and **⏳ Ready**.
- **Rests:** spend Hit Dice from My character after a **☾ Short rest**. A **⛺ Long rest** gives back half your Hit Dice.
- **Waiting for the DM:** your DM can ask for spells to wait for their OK. Then, after you click **Apply**, you'll see "waiting for the DM": the spell happens when the DM lets it, or you're told it failed (a counterspell, say) or was taken back.
- **Reactions:** when a foe leaves your reach, a card asks if you want to make an opportunity attack; when someone nearby casts a spell and you have Counterspell, a card asks if you want to counter it and with which slot. A slot of the spell's level or higher stops it; a lower one rolls your ability check for you. Click a button or let it time out.
- **Surprised:** if the DM marks you surprised, you can't move or act on your first turn, and you have no reaction until that turn ends.
- **Rules:** Tabletop follows the 2014 rules: the 2014 Player's Handbook spells, Exhaustion in six levels, and no Weapon Mastery.
- **Party:** the **Party** panel shows everyone's hit points, most hurt first, so healers know who to help. Click a name to find them on the map.
- **Joining late:** if you join a fight that's already going, a card asks you to roll initiative.
- **Summons:** creatures you summon appear next to you. Drag them, and attack with them from **Your summons** in My character. In a fight, Tasha's summons go right after you; a familiar, undead or conjured creature rolls its own initiative when you click **🎲 Init**. Conjure Animals and the other Conjure spells ask which creature you want. Misty Step and Dimension Door ask you to click where you appear.

## Items from the DM

Items the DM gives you appear under **From the DM** in My character. Use them from there: **🎯 Attack** with a weapon, **🧪 Drink** a potion (or **Give to…** someone else), **📜 Read** a scroll, **🪄 Use a charge** of a wand, **✨ Use on…** for a wondrous item, and **Wear** armour, shields, rings and cloaks so their AC and bonuses count.

## Your token's picture

Select your token and click **📷 Picture…** to use any picture as a round token. Drag it to frame your face, set the zoom and pick a frame.

Keep your character sheet in D&D Beyond as usual; Tabletop is for the map and the dice.
