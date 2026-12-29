SCHOLAR SORTER 1.1.1
====================

A browser extension for Chrome, Edge and Brave that adds a toolbar to Google
Scholar search results. Sort papers by citations or year, see which ones are
free to read, filter by publisher, and hide papers you have already read.


CONTENTS
--------
1. Features
2. Install
3. Update
4. How to use
5. Your read list
6. Supported Google Scholar sites
7. Privacy and permissions
8. Limitations
9. Troubleshooting
10. Project files


1. FEATURES
-----------
Sort results by:
  - Scholar order (the original order)
  - Most cited / least cited first
  - Newest / oldest first
  - Citations per year (helps newer papers compete with older ones)
  - Title A-Z

Filter results by:
  - Free to read only
  - From year
  - Minimum number of citations
  - Publisher (choose one or several)

Badges on every result:
  - Whether Scholar lists a free copy, with a direct link to it
  - A "Search free copy" link to Semantic Scholar when no free copy is listed
  - Publisher, citation count and year

Read tracking:
  - Mark papers as read, then hide them, grey them out, show them normally,
    or show only the papers you have read
  - Optionally mark a paper as read automatically when you open it
  - Search, export and import your read list

Load more results:
  - "+ Load next page" adds the next page of results to the current one, so
    sorting and filtering cover more papers


2. INSTALL
----------
1. Get the files. On GitHub, click Code > Download ZIP and unzip it, or clone
   the repository with git.
2. Open the extensions page:
     Chrome:  chrome://extensions
     Edge:    edge://extensions
     Brave:   brave://extensions
3. Turn on "Developer mode".
4. Click "Load unpacked" and select the folder that contains manifest.json.
5. Search on https://scholar.google.com. The toolbar appears above the results.

Keep the folder after installing: the browser loads the extension from it.


3. UPDATE
---------
1. Replace the files in the same folder with the new version.
2. Open the extensions page and click the reload icon on the Scholar Sorter
   card.
3. Refresh any open Google Scholar tabs.

Removing the extension deletes your read list. Export it first if you plan to
uninstall or move to another folder.


4. HOW TO USE
-------------
Sort            Pick an order from the "Sort" menu.
Filter          Set any combination of filters. A paper must match all of them.
Publisher       Open the "Publisher" menu and tick the ones you want. With
                nothing ticked, all publishers are shown.
More results    Click "+ Load next page". Each click adds one more page, and
                duplicates are removed.
Start over      "Reset filters" clears the sort order and filters. It does not
                change your read list or the "Papers I've read" setting.

The status line under the toolbar shows how many results are visible, how many
are free, and how many you have already read.

Your sort order, "Free to read only" and read settings are remembered between
searches. Year, citation and publisher filters apply to the current page only.


5. YOUR READ LIST
-----------------
Click "Mark as read" on any result. Read papers are hidden by default; change
this with the "Papers I've read" menu in the toolbar.

Tick "Auto-mark when I open a paper" to mark papers as read when you click
their title or their PDF/HTML link.

Click the extension icon in the browser toolbar to:
  - Search the list by title, publisher or venue
  - Unmark a paper so it shows in results again
  - Export the list to scholar-read-papers.json
  - Import a list exported earlier (adds to your list; existing entries stay)
  - Clear the whole list (click twice to confirm)

The list is stored in one browser profile and does not sync between devices.
Use Export and Import to move it.


6. SUPPORTED GOOGLE SCHOLAR SITES
---------------------------------
scholar.google.com       scholar.google.co.uk     scholar.google.ca
scholar.google.com.au    scholar.google.co.in     scholar.google.de
scholar.google.fr        scholar.google.es        scholar.google.it
scholar.google.co.jp     scholar.google.com.br    scholar.google.com.hk
scholar.google.com.sg

To add another one, add its address to "matches" in manifest.json and reload
the extension.


7. PRIVACY AND PERMISSIONS
--------------------------
  - The extension has no analytics and no server of its own.
  - Your read list and settings are stored locally in your browser.
  - "storage" permission: saves the read list and settings.
  - Access to the Google Scholar sites above: adds the toolbar and badges.
  - "+ Load next page" requests the next results page from Google Scholar.
  - "Search free copy" sends the paper's title to Semantic Scholar, only when
    you click it.


8. LIMITATIONS
--------------
  - Sorting and filtering cover only the results loaded on the page, not every
    match in Google Scholar.
  - Publisher names are detected from the venue and website text, so some may
    be wrong. Unrecognised ones show the website name or "Other / Unknown".
  - "No free copy listed" means Scholar shows no PDF or HTML link. A free copy
    may still exist elsewhere.
  - If Google changes the layout of Scholar, parts of the extension may stop
    working until it is updated.


9. TROUBLESHOOTING
------------------
The toolbar does not appear
  Check that you are on a search results page of a supported site and that the
  extension is enabled, then refresh the page.

Results are missing
  They may be hidden by a filter or because you marked them as read. Click
  "Reset filters" and set "Papers I've read" to "Show normally".

Google Scholar asks for a CAPTCHA
  Open Scholar's next page normally, solve the CAPTCHA, then try again.
  Loading many pages quickly makes this more likely.


10. PROJECT FILES
-----------------
manifest.json    Extension settings, permissions and supported sites
content.js       Toolbar, badges, sorting, filtering and page loading
content.css      Styles for the toolbar and badges
popup.html       Read list window
popup.js         Read list search, export, import and clear
icons/           Extension icons

Written in plain JavaScript, HTML and CSS (Manifest V3). There is nothing to
build and there are no dependencies.


Scholar Sorter is an independent project and is not affiliated with or endorsed
by Google.
