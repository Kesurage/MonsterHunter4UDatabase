# Experimental PC build source

The Windows/Linux builds ship on the Releases page. To rebuild from the web bundle:
copy app/src/main/assets/www next to these files as www/, then:

```
npx electron-packager . MH4U-Database --platform=win32 --arch=x64
```
