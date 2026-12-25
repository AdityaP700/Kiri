# 1: design-scout to art-director
Status: blocked

## What you are getting
No usable references yet. Chrome stopped drawing pages after the first site, so 0 of the 8 to 12 references count as really opened. This file says what happened and how to restart.

## Files
- This file only.
- `docs/design/REFERENCES.md` was not written, on purpose: there is nothing true to put in it.
- `docs/design/shots/` has no screenshots from this run.

## How to use it
Do not design from this. Once Chrome answers again, run design-scout again with the same brief, and start with this check:
1. Open `https://example.com/` in a new tab and take a screenshot. If that fails, stop: the sites are not the problem.
2. Do the light sites first (Karthik, Eldora UI, OpenWhispr, Rough Notation, Codrops), then Mobbin. Leave X for last: its video feed was the page open when the browser froze.
3. On X, leave out the bare word "origami". The results were mostly about Meta's Origami Studio and a robotics company called Origami. "papercraft", "pop-up book" and "folding paper" are the next words to try.

## Decisions, and why
- Did not fall back to search or text copies of pages: the brief says they do not count.
- Did not stop any program to free memory: none of them were started by this agent.

## Checked
| Action | Result |
| --- | --- |
| X, search "origami paper interface", videos only | Opened, one screenshot seen in the session, not saved. Signed in. Nothing useful in the results looked at. |
| X, second search (papercraft, pop-up book, folding paper) | Page froze before any result could be read. |
| https://roughnotation.com/ | Address loaded, but nothing could be seen or read. Not counted. |
| https://www.karthikmudunuri.in/ | Address loaded in three tabs, but nothing could be seen or read. Only the tab title came back: "Karthik Mudunuri, product designer". Not counted. |
| https://example.com/ | Same failure, so it is not one site's fault. |
| Free memory (15.7 GB laptop) | 0.12 to 1.63 GB. At the worst point the disk was 97% busy with about 25,000 memory pages a second. |
| Waited about 8 minutes until memory held above 1.2 GB, then tried again | Still failed, with 1.42 GB free. |
| Saving a screenshot to disk | Never worked. The first try failed with "Cannot access a chrome-extension:// URL of different extension". |

## Not done, or not sure
- **Cause not proven.** Very low memory is the likely start. It may not be the whole story, because Chrome stayed stuck after memory recovered. Another Chrome extension may also be interfering (see the error above), or Chrome may be waiting on a prompt that this agent cannot see.
- **Karthik: not confirmed.** The site belongs to a Karthik Mudunuri who calls himself a product designer. Nothing seen shows he is the Karthik the user meant.
- **"Symbiotic portfolio": not looked for.** The browser failed first. Confidence: none.
- Mobbin, Codrops, fabulab, Eldora UI, OpenWhispr and the named list: not opened.
- Phone width: not tried. The Chrome window was 775 x 735 on the outside.

## What I need from you
Nothing from art-director. From the user, through the lead:
1. Fully quit and reopen Chrome (Browser 1), and look for any prompt waiting there.
2. Free some memory first. The largest users were Claude (4.8 GB), WSL (4.4 GB), VS Code (3.9 GB) and Brave (3.0 GB).
3. If screenshots still fail, consider turning off for a while any extension that adds things to web pages.
4. Links, if they have them, to the "symbiotic portfolio" post and to the right Karthik.
