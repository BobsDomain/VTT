# Makes tests/fixtures/sample-adventure.pdf: a small made-up adventure laid out like a published one
# (a rules-free intro, a chapter with keyed areas and boxed read-aloud text, a map with its caption,
# a creature's stat block and a magic item), for tests/adv31.test.js. Run: python3 tests/fixtures/make-adventure-pdf.py
import os
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor

W, H = letter
out = os.path.join(os.path.dirname(__file__), 'sample-adventure.pdf')
c = canvas.Canvas(out, pagesize=letter)
BODY, BOLD, ITAL, HEAD, BOX = 'Times-Roman', 'Times-Bold', 'Times-Italic', 'Helvetica-Bold', 'Helvetica'

class Col:
    def __init__(self, x, y, w=250): self.x, self.y, self.w = x, y, w
    def text(self, s, font=BODY, size=10, lead=12.5):  # words in *stars* are bold, like creature names in a published adventure
        words = [(w.strip('*'), BOLD if '*' in w else font) for w in s.split()]
        sp = c.stringWidth(' ', font, size)
        line, wid = [], 0
        def flush():
            x = self.x
            for t, f in line: c.setFont(f, size); c.drawString(x, self.y, t); x += c.stringWidth(t, f, size) + sp
            self.y -= lead
        for t, f in words:
            ww = c.stringWidth(t, f, size)
            if line and wid + sp + ww > self.w: flush(); line, wid = [], 0
            wid += (sp if line else 0) + ww; line.append((t, f))
        if line: flush()
        self.y -= 4
    def label(self, lab, s):  # **Label.** text (words in *stars* bold too)
        c.setFont(BOLD, 10); c.drawString(self.x, self.y, lab); off = c.stringWidth(lab + ' ', BOLD, 10)
        words = [(w.strip('*'), BOLD if '*' in w else BODY) for w in s.split()]
        sp = c.stringWidth(' ', BODY, 10); x = self.x + off
        for t, f in words:
            ww = c.stringWidth(t, f, 10)
            if x + ww > self.x + self.w: self.y -= 12.5; x = self.x
            c.setFont(f, 10); c.drawString(x, self.y, t); x += ww + sp
        self.y -= 16.5
    def head(self, s, size=13): self.y -= 4; c.setFont(HEAD, size); c.drawString(self.x, self.y, s); self.y -= size + 4
    def box(self, s):
        lines, line = [], ''
        for w in s.split():
            t = (line + ' ' + w).strip()
            if c.stringWidth(t, BOX, 9) > self.w - 16: lines.append(line); line = w
            else: line = t
        lines.append(line)
        h = len(lines) * 12 + 10
        c.setFillColor(HexColor('#dbe7f3')); c.rect(self.x, self.y - h + 10, self.w, h, stroke=0, fill=1); c.setFillColor(HexColor('#000000'))
        for l in lines: c.setFont(BOX, 9); c.drawString(self.x + 8, self.y, l); self.y -= 12
        self.y -= 12
def footer(n):
    c.setFont(BODY, 8); c.drawString(W / 2 - 10, 24, str(n))

# page 1: title
c.setFont(HEAD, 30); c.drawString(60, H - 140, 'THE SUNKEN LANTERN')
c.setFont(BODY, 12); c.drawString(60, H - 170, 'A short adventure for four 1st-level characters')
footer(1); c.showPage()

# page 2: running the adventure
c.setFont(HEAD, 22); c.drawString(50, H - 70, 'RUNNING THE ADVENTURE')
L = Col(50, H - 110)
L.head('OVERVIEW')
L.text('The village of Fennmoor has lost its lighthouse keeper. Strange lights glow in the old smugglers cellar beneath the lighthouse, and the fishing boats no longer come home before dark.')
L.text('The characters are asked by the reeve to find out what happened to the keeper and to bring the lantern back to the tower.')
L.head('ADVENTURE BACKGROUND')
L.text('Long ago smugglers used the cellar to hide their goods. When the keeper went down to look for a lost cat, he woke the creatures that live in the dark below the tower.')
footer(2); c.showPage()

# page 3: chapter 1 start
c.setFont(BODY, 11); c.drawString(50, H - 60, 'CHAPTER 1')
c.setFont(HEAD, 22); c.drawString(50, H - 86, 'THE LIGHTHOUSE')
L = Col(50, H - 120); R = Col(320, H - 120)
L.text('This chapter covers the lighthouse and the cellar beneath it. The cellar is dark unless the characters bring light.')
L.head('LIGHTHOUSE LOCATIONS', 12)
L.text('The following locations are keyed to map 1.')
L.head('L1: TOWER DOOR', 11)
L.box('The heavy oak door hangs open, creaking in the wind. Sand has drifted across the floor inside, and a trail of wet footprints leads to a trapdoor.')
L.text('The footprints belong to the keeper. A successful DC 12 Wisdom (Survival) check shows they are three days old.')
L.head('L2: STORE ROOM', 11)
L.box('Barrels of lamp oil line the walls of this cramped room. Something skitters behind them.')
L.text('Two *giant* *rats* hide behind the barrels and attack anyone who comes close. They flee when badly hurt.')
R.head('L3: SMUGGLERS CELLAR', 11)
R.box('Water drips from the low ceiling. In the middle of the cellar stands a green-glowing lantern, and beside it something long dead slowly turns its head.')
R.text('A *bog* *lurker* guards the lantern. It fights until destroyed.')
R.label('2nd-Level Characters.', 'If the characters are 2nd level, add one *zombie.*')
R.label('Treasure.', 'The keeper left a potion of healing in a crate.')
R.head('L4: KEEPERS ROOM', 11)
R.box('A narrow bed, a desk covered in charts, and a cold stove fill this round room at the top of the stairs.')
R.text('The keeper hides here, too frightened to go back down. He gladly tells the characters what he saw.')
footer(3); c.showPage()

# page 4: the map, with its caption
c.setFillColor(HexColor('#8b7d6b')); c.rect(40, H - 520, 530, 460, stroke=0, fill=1)
c.setStrokeColor(HexColor('#3d352c')); c.setLineWidth(0.6)
for i in range(0, 531, 22): c.line(40 + i, H - 520, 40 + i, H - 60)
for j in range(0, 461, 22): c.line(40, H - 520 + j, 570, H - 520 + j)
c.setFillColor(HexColor('#000000'))
c.setFont(BODY, 8); c.drawString(44, H - 534, 'MAP 1: THE LIGHTHOUSE')
L = Col(50, H - 560)
L.text('The lighthouse stands on a rock at the end of the harbour wall. Its lamp has been dark for three nights.')
footer(4); c.showPage()

# page 5: appendix, a stat block and a magic item
c.setFont(HEAD, 18); c.drawString(50, H - 60, 'APPENDIX: CREATURES AND ITEMS')
L = Col(50, H - 100); R = Col(320, H - 100)
L.head('POTION OF HEALING', 11)
c.setFont(ITAL, 9); c.drawString(L.x, L.y, 'Potion, Common'); L.y -= 14
L.text('You regain 2d4 + 2 hit points when you drink this potion. The potion\'s red liquid glimmers when agitated.')
R.head('BOG LURKER', 12)
c.setFont(ITAL, 8.5); c.drawString(R.x, R.y, 'Medium Undead, Neutral Evil'); R.y -= 14
def sb(lab, val):
    c.setFont(BOLD, 8.5); c.drawString(R.x, R.y, lab); c.setFont(BOX, 8.5); c.drawString(R.x + c.stringWidth(lab + ' ', BOLD, 8.5), R.y, val); R.y -= 11
sb('Armor Class', '12 (natural armor)'); sb('Hit Points', '26 (4d8 + 8)'); sb('Speed', '20 ft., swim 30 ft.')
c.setFont(BOLD, 8.5); c.drawString(R.x, R.y, 'STR    DEX    CON    INT    WIS    CHA'); R.y -= 11
c.setFont(BOX, 8.5); c.drawString(R.x, R.y, '14 (+2) 10 (+0) 15 (+2) 5 (-3) 9 (-1) 6 (-2)'); R.y -= 13
sb('Damage Immunities', 'poison'); sb('Senses', 'darkvision 60 ft., passive Perception 9'); sb('Languages', 'understands Common but can\'t speak')
sb('Challenge', '1/2 (100 XP)    Proficiency Bonus +2')
R.y -= 4
c.setFont(BOLD, 8.5); c.drawString(R.x, R.y, 'Swamp Stench.'); c.setFont(BOX, 8.5); c.drawString(R.x + 60, R.y, 'Creatures within 5 feet have disadvantage'); R.y -= 11
c.drawString(R.x, R.y, 'on attack rolls against it.'); R.y -= 14
c.setFont(HEAD, 10); c.drawString(R.x, R.y, 'ACTIONS'); R.y -= 13
c.setFont(BOLD, 8.5); c.drawString(R.x, R.y, 'Claw.'); c.setFont(ITAL, 8.5); c.drawString(R.x + 26, R.y, 'Melee Weapon Attack:'); c.setFont(BOX, 8.5); c.drawString(R.x + 112, R.y, '+4 to hit, reach 5 ft., one'); R.y -= 11
c.drawString(R.x, R.y, 'target. Hit: 7 (2d4 + 2) slashing damage.'); R.y -= 11
footer(5); c.showPage()
c.save()
print('wrote', out)
