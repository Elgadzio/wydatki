# Wydatki

Prywatna aplikacja do budżetu domowego, działająca na telefonie, tablecie i PC jako PWA
(instaluje się z przeglądarki i działa offline).

- Ręczne dodawanie wydatków i przychodów, kategorie, miesięczne budżety
- Widok miesiąca (bilans, budżety, wydatki wg kategorii, lista transakcji)
- Widok roku (wykres i tabela miesiąc po miesiącu, kategorie, stopa oszczędności)
- **Szyfrowana end-to-end synchronizacja przez OneDrive**: żadnego serwera, Microsoft widzi tylko szyfrogram
- **Apple Wallet**: skrót iOS zapisuje każdą płatność w pliku w pamięci telefonu, a aplikacja importuje je jednym stuknięciem ([instrukcja](docs/skrot-wallet.md))
- Automatyczne reguły kategoryzacji (uczą się z Twoich poprawek), kopia zapasowa JSON

## Jak to działa

```
 iPhone                                    OneDrive (folder aplikacji)
 ┌──────────────────────┐                  ┌───────────────────────────────┐
 │ PWA + IndexedDB      │  zaszyfrowane →  │ meta.json        (sól)        │
 │ (pełna kopia lokalna)│  ← zaszyfrowane  │ devices/<id>.enc (stan urz.)  │
 └──────────────────────┘                  └───────────────────────────────┘
            ▲ import (przycisk „Wallet”)                 ▲ ▼ zaszyfrowane
 ┌──────────────────────┐                  ┌───────────────────────────────┐
 │ Na moim iPhonie/     │                  │ PC / tablet: PWA + IndexedDB  │
 │ Wydatki/wallet.txt   │                  └───────────────────────────────┘
 └──────────────────────┘
            ▲ dopisuje linię po płatności
   Skróty iOS: Portfel → „Gdy użyto karty”
```

- Każde urządzenie trzyma pełną kopię danych lokalnie i zapisuje do OneDrive **tylko swój plik**
  `devices/<id>.enc`. Dzięki temu OneDrive nigdy nie tworzy konfliktów. Urządzenie scala pliki
  pozostałych; przy konflikcie rekordu wygrywa nowsza zmiana.
- Klucz AES-256-GCM powstaje z Twojego hasła (PBKDF2, 600 000 iteracji) i jest przechowywany
  tylko na urządzeniu, jako nieeksportowalny klucz WebCrypto. **Hasła nie da się odzyskać.**
- Aplikacja ma uprawnienie `Files.ReadWrite.AppFolder`, czyli dostęp wyłącznie do własnego
  folderu `OneDrive/Aplikacje/<nazwa>`, a nie do całego dysku.
- W chmurze nie ma nic jawnego: płatności z Wallet czekają na import w pamięci iPhone'a,
  a do OneDrive trafiają dopiero zaszyfrowane.

## Uruchomienie lokalnie

```powershell
npm install
npm run dev
```

Bez konfiguracji OneDrive aplikacja działa w pełni, ale tylko na jednym urządzeniu.

## Konfiguracja OneDrive (jednorazowo)

1. Wejdź na <https://entra.microsoft.com> → **App registrations** → **New registration**
   (osobiste konto Microsoft wystarczy).
   - Name: `Wydatki` (pod tą nazwą powstanie folder `OneDrive/Aplikacje/Wydatki`)
   - Supported account types: **Personal Microsoft accounts only**
   - Redirect URI: platforma **Single-page application (SPA)**, adres `http://localhost:5173/`
2. Po utworzeniu skopiuj **Application (client) ID**.
3. W **Authentication** dodaj kolejne Redirect URI (SPA) dla adresu, pod którym będzie
   hostowana aplikacja, np. `https://<login>.github.io/wydatki/`.
4. W **API permissions** upewnij się, że są `Files.ReadWrite.AppFolder` i `User.Read`
   (Microsoft Graph, delegated). Zgody administratora nie trzeba.
5. Utwórz plik `.env.local`:

   ```
   VITE_MS_CLIENT_ID=<skopiowany client id>
   ```

Client ID nie jest tajny, bo aplikacje SPA nie mają sekretów. Bezpieczeństwo danych zapewnia
szyfrowanie hasłem.

## Hosting (żeby działało na telefonie)

Do telefonu potrzebny jest adres HTTPS. Najprościej przez **GitHub Pages**: hostowany jest
tylko statyczny kod aplikacji, a dane nigdy tam nie trafiają.

```powershell
$env:BASE="/wydatki/"; npm run build
```

Zawartość `dist/` wrzuć na GitHub Pages. W repozytorium jest też gotowy workflow
`.github/workflows/deploy.yml`; ustaw w repozytorium zmienną `VITE_MS_CLIENT_ID`
(Settings → Secrets and variables → Actions → Variables).

Instalacja na iPhonie/iPadzie: otwórz adres w Safari → Udostępnij → **Do ekranu początkowego**.
Na PC: Edge/Chrome → ikona instalacji w pasku adresu.

## Testy

```powershell
npm test
```

## Plany

- Import wyciągów CSV z banku z dopasowaniem duplikatów do transakcji z Wallet
- Automatyczne pobieranie transakcji z banku (PSD2 przez pośrednika, np. Enable Banking)
- Transakcje cykliczne, wiele walut
