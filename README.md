# Vinkælderen

Et dansk katalog over vinsamlingen, der kører i browseren på telefonen.

- Skan stregkoden for at sætte flasker ind eller tage dem ud.
- Den indbyggede vinguide (`guide.js`) beskriver druer og områder, og hvad de passer til af mad.
- Alle data gemmes kun på telefonen (localStorage). Sikkerhedskopi kan gemmes som fil.

Har flasken ingen stregkode, læses teksten på etiketten direkte på telefonen med [Tesseract.js](https://github.com/naptha/tesseract.js) 6.0.1 (Apache-2.0, filerne i `ocr/`), og et lille billede af etiketten gemmes i telefonens IndexedDB.

Stregkoder læses med [ZXing](https://github.com/zxing-js/library) 0.21.3 (MIT, se `zxing-LICENSE`).
