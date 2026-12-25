// @ts-check
// Liste häufiger Passwörter (lokal, kein Netzwerk). Herkunft: bekannte öffentliche Top-Listen
// (englisch, z. B. verbreitete Leak-Statistiken) plus typisch deutsche Muster, Tastaturfolgen und
// Jahreszahlvarianten, von Hand auf Einträge mit mindestens 8 Zeichen reduziert und kleingeschrieben
// (kürzere fängt die Längenregel). Dient nur dem informativen Stärke-Hinweis, blockiert nichts.

const RAW = `
password password1 password12 password123 password1234 password12345 password123456 passw0rd p@ssw0rd p@ssword
passwort passwort1 passwort12 passwort123 passwort1234 passwort12345 passwort123456 passwort! passwort2023 passwort2024 passwort2025
12345678 123456789 1234567890 12345678910 123456789012 11111111 111111111 1111111111 00000000 000000000 0000000000
22222222 33333333 44444444 55555555 66666666 77777777 88888888 99999999 123123123 12341234 12345679 987654321 9876543210 87654321 98765432
qwertyui qwertyuiop qwerty123 qwerty1234 qwerty12345 qwertz123 qwertzui qwertzuiop qwertz1234 asdfghjk asdfghjkl asdf1234 asdfasdf
yxcvbnm1 zxcvbnm1 zxcvbnm123 zxcvbnm! 1qaz2wsx 1q2w3e4r 1q2w3e4r5t 1q2w3e4r5t6y q1w2e3r4 q1w2e3r4t5 1qazxsw2 qazwsxedc
abcd1234 abcd12345 abc12345 abc123456 abcdefgh abcdefghi abcdefghij abcdefg1 a1b2c3d4 aaaaaaaa
iloveyou iloveyou1 iloveyou2 iloveyou123 ichliebedich ichliebdich liebe123 liebelieb
welcome1 welcome12 welcome123 willkommen willkommen1 willkommen123 hallo123 hallo1234 hallo12345 halloallo hallowelt hallo.123
letmein1 letmein12 letmein123 changeme changeme1 changeme123 trustno1 admin123 admin1234 admin12345 administrator adminadmin
superman superman1 batman123 spiderman starwars starwars1 pokemon1 pokemon123 minecraft minecraft1 fortnite1
football football1 football123 fussball fussball1 fussball123 baseball baseball1 basketball hockey123 handball1 bayern123 bayernmuenchen
dortmund dortmund09 schalke04 werderbremen hamburger hsv12345 eintracht
sunshine sunshine1 princess princess1 princess123 butterfly dragon123 monkey123 shadow123 master123 mustang1 michael1 jordan23
jennifer ashley123 daniel123 thomas123 andreas1 michael123 stefan123 christian christian1 sebastian sebastian1 alexander alexander1
maximilian maximilian1 katharina jessica1 nicole123 sabrina1 sandra123 monika123 petra1234
schatz123 schatzi123 schatzi1 schaetzchen mausi123 mausimaus bärchen123 baerchen1 hasimaus1 sonnenschein sonne123 sonnenblume
schmetterling schmetterling1 spatzi123 engel123 engelchen
geheim123 geheim1234 geheimnis geheimnis1 gehe1mnis meinpasswort meinpasswort1 meinpasswort123 mein-passwort deinpasswort
test1234 test12345 test123456 testtest testtest1 testuser1 testpasswort demo1234 demodemo guest1234 gast1234
sommer2020 sommer2021 sommer2022 sommer2023 sommer2024 sommer2025 sommer123 winter2020 winter2021 winter2022 winter2023 winter2024 winter2025
herbst2023 herbst2024 herbst2025 fruehling1 fruehling2024 summer2020 summer2021 summer2022 summer2023 summer2024 summer2025 winter123
januar2024 februar2024 maerz2024 april2024 mai2024 juni2024 juli2024 august2024 september1 oktober2024 november2024 dezember2024
berlin123 berlin1234 hamburg123 muenchen1 muenchen123 koeln1234 frankfurt1 stuttgart1 deutschland deutschland1 deutschland123 germany123 germany1
computer computer1 computer123 internet internet1 internet123 laptop123 handy1234 telefon123 samsung1 iphone123 google123 facebook1 youtube123
master123 login123 login1234 user1234 user12345 default1 secret123 secret1234 qwe12345 qweasdzxc qweqweqwe
freedom1 whatever1 whatever123 matrix123 cheese123 pepper123 ginger123 chocolate chocolate1 cookie123 banana123 orange123 hunter123 hunter12
1234qwer 1234abcd 12qwaszx 123qweasd 123qwe123 123abc123 1a2b3c4d 1a2b3c4d5e 123456a! a123456789 a1234567 a12345678 aa123456 aa12345678
qwer1234 qwer12345 asd12345 asdfgh123 zaq12wsx zaq1zaq1 pass1234 pass12345 pass123456 passpass passpass1 pass.word
iloveu123 loveyou1 lovelove lovelove1 love1234 love12345 forever1 trustno12 monkey12 dragon12 football12 baseball12
2000-01-01 01011990 01011980 01012000 12121212 10101010 20202020 12345123 123456123 123654789 147258369 159753456 741852963 789456123 321654987 654321654
11223344 112233445566 1122334455 12344321 123321123 1234554321 1357924680 2468013579
username username1 mypassword mypassword1 mypass123 yourpassword newpassword newpass123 oldpassword12
`;

/** Kleingeschriebene Einträge mit mindestens 8 Zeichen. */
export const COMMON_PASSWORDS = new Set(
  RAW.split(/\s+/)
    .map((w) => w.normalize('NFKC').toLowerCase())
    .filter((w) => [...w].length >= 8),
);
