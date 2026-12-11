# Privacy note for kitab-sources

Last updated: December 11, 2026.

This repository holds the list of book sources ("recipes") that the
Kitab app can add. It contains no user data and collects none.

How it touches your privacy, honestly:

- When Kitab loads the source list, it fetches `index.json` from this
  repository on GitHub. GitHub can see your IP address and the time of
  that fetch, as with any file download. No account, identifier, or
  tracking token is included.
- Each recipe only tells Kitab which websites a source uses. When you
  browse, search, or download through a source, Kitab talks directly
  to that source's websites, which see your IP address, your search
  words, and the book you download. Searching all sources at once
  sends your search words to each of them.
- Sources are checked daily against the real sites by an automated
  workflow in this repository. Those checks use test searches from
  GitHub's machines, never from your phone, and contain no user data.

Full app privacy details: https://github.com/mrboora04/Kitab/blob/main/PRIVACY.md
