#!/bin/zsh
# Monta "Hollywood Animal Planner.app" na pasta indicada (padrão: mac/build). Precisa do Xcode ou das Command Line Tools.
set -e
cd "${0:A:h}/.."
out="${1:-mac/build}"; app="$out/Hollywood Animal Planner.app"
npm run build
rm -rf "$app"; mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp -R dist "$app/Contents/Resources/web"
for arch in arm64 x86_64; do swiftc -O -target $arch-apple-macos12 mac/main.swift -o "$out/planner-$arch"; done
lipo -create "$out"/planner-{arm64,x86_64} -output "$app/Contents/MacOS/planner"; rm "$out"/planner-{arm64,x86_64}
[ -f mac/icon.icns ] && cp mac/icon.icns "$app/Contents/Resources/"
cat > "$app/Contents/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>local.hollywood-animal-planner</string>
<key>CFBundleName</key><string>Hollywood Animal Planner</string>
<key>CFBundleExecutable</key><string>planner</string>
<key>CFBundleIconFile</key><string>icon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>2.0.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>12.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
P
echo "$app"
