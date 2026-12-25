# What happens to your photo

> **Draft until the audit in Step 6 passes.** This describes how Shoebox is meant to work. The tests in `tests/privacy/` decide whether it is true.

**Your photo stays on your device.** Shoebox has no accounts and no upload. The cutting, folding and filming all happen inside your browser.

## Your photo

- When you add a photo, the page opens it in your device's memory and cuts it into layers of paper there.
- It is never sent to us or to anyone else.
- It is never saved by the page. Reload or close the page and it is gone from Shoebox. Your own copy is not touched.
- The clip is a new video of the paper box. The hidden details in your photo, such as its file name, date and location, are not copied into it.

## What is remembered

These stay in your browser, on your device, so your next visit is easier:

- **Your choices:** the fold, paper, colours, decorations and layers.
- **Your message** on the ribbon, word for word. On a shared computer, the next person who opens Shoebox in the same browser can see it. Clear the message to remove it.
- **The scissors:** the 41 MB helper that does the cutting, so it is fetched only once.

There are no cookies. To remove everything, clear the site data for Shoebox in your browser's settings.

## What the page does fetch

Only files from its own address:

- the page itself, with its lettering, drawings and sample photos
- the scissors (41 MB), the first time you add a photo

These are fetched, never sent: your photo and your message are not part of the request. There are no visitor counters, no adverts, and nothing loaded from another site. After your first box you can turn off your internet and, with the page still open, make another.

The camera and phone tilt are used only if you choose them. The pictures and movements stay on your device too.

## What we cannot promise

- **Once you share a clip, the app you share it with has it.** Your photo can be seen in that clip, and that app's own rules apply. The same goes for anyone you send it to.
- **The company that hosts this page can see ordinary visit information,** as with any website: your IP address, the time, which files were fetched and which browser you use.
- **Links that open X take you to X.** From there, X's rules apply. We do not tell X which page you came from.
- **Your browser and its add-ons are outside our control.** An add-on that may read every page can read this one. A browser may also contact its own maker: Chrome, for example, contacts Google by itself on pages that have a text box. That request does not come from Shoebox.

## How we check it

- The site tells your browser to refuse sending data from the page to any other address, both in the page and in the helper that sees your photo.
- That rule does not cover everything: it cannot stop a page from sending data to its own address, opening a link, or making a direct call to another computer. So automatic tests watch a whole visit, from first load to saved clip, and fail if anything is sent.
- More tests look through everything the browser keeps, and search the finished clip for the photo's hidden details.
