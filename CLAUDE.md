# Bändisimulaattori

## Peli

Selaimessa toimiva bändisimulaattori, ensisijaisesti puhelimen kosketusnäytölle. Pelaaja valitsee roolin ja tyylilajin ja toistaa soiton rytmiä:

- napautus = yksittäinen isku tai nuotti
- pyyhkäisy = esim. liuku tai filli
- venytys = pidä pohjassa ja vedä, esim. kielen venytys

Aluksi rock-/metallibändi: laulu, kitara, basso ja rummut.

Soittimia ja tarvikkeita voi päivittää. Niillä on humoristiset, aitoja merkkejä mukailevat nimet: Bender, Febaniz, Gibsoff, Marsupial (vahvistin), Zildjan't (symbaalit), Peril (rummut), Unshure (mikrofoni). Ei aitoja logoja.

## Tekniikka

- HTML, CSS ja JavaScript, ei lisäkirjastoja, julkaisu GitHub Pagesissa
- Ajoitus Web Audio API:n kellosta, ja viiveen kalibrointi
- Kappaleet sävelletään ja soitetaan koodilla, ei olemassa olevia kappaleita
- Soittimien äänissä saa käyttää CC0-lisensoituja näytteitä yksittäisistä iskuista ja nuoteista. Lähteet merkitään tiedostoon `CREDITS.md`
- Koodi englanniksi, pelin tekstit ja selitykset suomeksi

## Vaiheet

1. Rummut, yksi lyhyt kappale, vain napautukset ja osumatarkkuus
2. Pyyhkäisyt ja venytykset
3. Muut roolit
4. Raha, kauppa ja päivitykset
5. Uudet tyylilajit

## Työtapa

- Kerro ennen muutoksia, mitä aiot tehdä, ja odota käyttäjän hyväksyntää.
- Tee yksi asia kerrallaan.
- Päivitä jokaisessa julkaisussa `index.html`:n `?v=`-numerot sekä aloitusnäkymän versionumero ja aika (Suomen aikaa).
- Selitä koodi lopuksi ja kerro, miten käyttäjä testaa sen.
