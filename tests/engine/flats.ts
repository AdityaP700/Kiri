import { canvasOf, penOf } from './help';

/** Flat pictures of our own making: nothing in them is nearer than anything else. */
export const flats: Record<string, () => HTMLCanvasElement> = {
  logo() {
    const c = canvasOf(1000, 1000), g = penOf(c); g.fillStyle = '#fff'; g.fillRect(0, 0, 1000, 1000);
    g.fillStyle = '#1d3a8a'; g.beginPath(); g.arc(500, 360, 190, 0, 7); g.fill();
    g.fillStyle = '#ffb31a'; g.beginPath(); g.moveTo(500, 210); g.lineTo(620, 450); g.lineTo(380, 450); g.fill();
    g.fillStyle = '#222'; g.textAlign = 'center'; g.font = 'bold 120px Arial'; g.fillText('PAPER MILL', 500, 700); g.font = '52px Arial'; g.fillText('good things, folded by hand', 500, 790);
    return c;
  },
  wide() {
    const c = canvasOf(1500, 420), g = penOf(c); g.fillStyle = '#fff'; g.fillRect(0, 0, 1500, 420);
    g.fillStyle = '#d3195c'; g.beginPath(); g.roundRect(60, 90, 240, 240, 60); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(180, 210, 60, 0, 7); g.fill();
    g.fillStyle = '#222'; g.font = 'bold 170px Arial'; g.fillText('Northwind & Co', 350, 270, 1090);
    return c;
  },
  screenshot() {
    const c = canvasOf(780, 1600), g = penOf(c); g.fillStyle = '#f4f5f7'; g.fillRect(0, 0, 780, 1600);
    g.fillStyle = '#0a6f5c'; g.fillRect(0, 0, 780, 170); g.fillStyle = '#fff'; g.font = 'bold 44px Arial'; g.fillText('Family group', 150, 110); g.beginPath(); g.arc(80, 95, 40, 0, 7); g.fill();
    ['Are you coming on Friday?', 'Yes! Bringing cake', 'What time should we be there', 'Seven, and take a coat', 'It is going to snow all night', 'Best news of the week'].forEach((s, i) => {
      const mine = i % 2, y = 230 + i * 200; g.fillStyle = mine ? '#d6f5c9' : '#fff'; g.beginPath(); g.roundRect(mine ? 130 : 30, y, 620, 150, 26); g.fill();
      g.fillStyle = '#222'; g.font = '38px Arial'; g.fillText(s, (mine ? 130 : 30) + 34, y + 85, 560);
    });
    return c;
  },
  poster() {
    const c = canvasOf(900, 1100), g = penOf(c), sky = g.createLinearGradient(0, 0, 0, 1100); sky.addColorStop(0, '#3b1d5e'); sky.addColorStop(1, '#ff8a70'); g.fillStyle = sky; g.fillRect(0, 0, 900, 1100);
    g.fillStyle = '#ffd166'; g.beginPath(); g.arc(450, 520, 210, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 130px Georgia'; g.fillText('SUMMER', 450, 260); g.fillText('NIGHTS', 450, 900); g.font = '48px Georgia'; g.fillText('open air music, 12 to 14 June', 450, 1000);
    return c;
  },
  dark() {
    const c = canvasOf(1200, 900), g = penOf(c); g.fillStyle = '#101418'; g.fillRect(0, 0, 1200, 900); g.font = '30px monospace';
    for (let i = 0; i < 20; i++) { g.fillStyle = ['#7bc8a4', '#ffd166', '#e2e2e2', '#ff8a70'][i % 4]; g.fillText('const box = fold(paper, ' + 'depth, '.repeat(i % 5) + i + ');', 60 + i % 3 * 40, 60 + i * 42); }
    return c;
  },
  page() {
    const c = canvasOf(850, 1100), g = penOf(c); g.fillStyle = '#fdfdfb'; g.fillRect(0, 0, 850, 1100); g.fillStyle = '#222'; g.font = 'bold 50px Georgia'; g.fillText('A letter to the north', 90, 130); g.font = '26px Georgia';
    for (let i = 0; i < 22; i++) g.fillText('the quick brown fox jumps over the lazy dog and runs'.slice(i % 7, 52 - i % 5), 90, 210 + i * 38);
    return c;
  },
};
