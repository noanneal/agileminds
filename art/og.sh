#!/bin/zsh
# Renders art/og.html to public/og.jpg. Run it from anywhere after changing the picture.
cd "$(dirname "$0")"
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --allow-file-access-from-files --user-data-dir="$TMPDIR/agileminds-og" --window-size=1200,630 --virtual-time-budget=3000 --screenshot="$PWD/og.png" "file://${PWD// /%20}/og.html" >/dev/null 2>&1
sips -s format jpeg -s formatOptions 88 og.png --out ../public/og.jpg >/dev/null && rm og.png
sips -g pixelWidth -g pixelHeight ../public/og.jpg | tail -2
