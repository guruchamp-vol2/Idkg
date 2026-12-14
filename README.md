# Plate Maker

Plate Maker is a small, static web app for personalizing and generating 3D-printable nameplates. Enter a name, choose the dimensions and letter style, then download a binary STL made entirely in the browser.

## Run locally

Open `index.html` in a modern browser, or serve this directory with any static web server:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Print notes

- The STL uses a 0.5 mm voxel resolution and contains a single watertight solid.
- The default design is 120 × 30 mm, with a 3 mm base and 1.5 mm raised lettering.
- Print flat with the lettering facing up. A 0.4 mm nozzle is recommended.
- Font rendering and the interface use system fonts; no external assets are required.

All geometry is generated locally. The name and design are never sent to a server.
