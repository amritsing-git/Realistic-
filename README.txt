ALYREN REPAIR UPDATE — 03 DECEMBER 2026

FIXES INCLUDED
1. Add Product now disables the submit button while working and shows progress text (checking, photo upload count, saving product). Duplicate taps are blocked.
2. Up to 3 product photos upload in parallel to reduce waiting time.
3. Removes Android's blue tap-highlight flash while keeping a visible keyboard focus outline.
4. Customer product detail now has a horizontally swipeable photo gallery, plus tappable thumbnails.
5. Owner product catalogue thumbnails now have explicit image sizing so real photos fill the thumbnail.
6. Storefront handles image_urls whether Supabase returns it as a JSON array or JSON string.

FILES
Replace all 7 website files in the same project root:
index.html, dashboard.html, app.js, styles.css, store.html, storefront.js, storefront.css

DATABASE
The existing product_photos_storage_setup.sql is included for reference. If you already ran it successfully, do not run it again unnecessarily. If you have not run it, run it once in Supabase SQL Editor.

PUBLISH
1. Extract this ZIP.
2. Upload/replace all 7 website files together in the same root folder.
3. Publish/deploy the site.
4. Open the customer store and owner dashboard with a hard refresh / clear browser cache if old files remain.
5. Add a test product with 2-3 photos. Confirm the photos preview, wait for upload progress to finish, then open the public store and tap the product. Swipe left/right across the large product photo.

IMPORTANT
The code was syntax-checked locally. Live upload speed, Supabase permissions, and actual image URLs must still be tested on the deployed site. If an image still shows only the first letter, send the exact product row screenshot and any upload error message. Existing dashboard layout and theme were not intentionally redesigned.
