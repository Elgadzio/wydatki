# Skrót iOS: płatność w Apple Wallet → wydatek w aplikacji

Po każdej płatności Apple Pay iPhone dopisuje jedną linię do pliku `wallet.txt`
**w pamięci telefonu** (Pliki → Na moim iPhonie). Plik nie trafia do żadnej chmury.
W aplikacji Wydatki stukasz **Wallet** (widok miesiąca) albo **Importuj płatności z Wallet**
(Ustawienia) i wybierasz ten plik. Aplikacja dodaje nowe płatności, przypisuje kategorie
według reguł, szyfruje je i synchronizuje z innymi urządzeniami.

Ten sam plik możesz importować dowolnie często. Płatności zaimportowane wcześniej
(także na innym urządzeniu) albo usunięte w aplikacji są pomijane.

## Wymagania

- iOS 17 lub nowszy (w iOS 26+ wyzwalacz nazywa się „Portfel”, wcześniej „Transakcja”)
- Karta płatnicza dodana do Apple Pay

## Konfiguracja (jednorazowo, ok. 5 minut)

### 1. Folder na plik

Otwórz **Pliki** → **Przeglądaj** → **Na moim iPhonie** → przytrzymaj puste miejsce →
**Nowy folder** → nazwij go `Wydatki`.

### 2. Automatyzacja

1. **Skróty** → zakładka **Automatyzacja** (na dole ekranu) → **+**.
2. Wybierz wyzwalacz **Portfel** → **Gdy użyto karty** (w starszym iOS: **Transakcja**).

   > Akcje Portfela widoczne przy dodawaniu akcji do skrótu („Otwórz kartę”,
   > „Poproś o płatność”, „Wyślij płatność”) to coś innego. Potrzebny jest wyzwalacz.

3. Zaznacz karty i zostaw zaznaczone **wszystkie** kategorie sprzedawców
   (po zawężeniu kategorii automatyzacja potrafi przestać działać).
4. **Uruchom natychmiast** → **Dalej** → **Nowy pusty skrót**.

### 3. Akcja „Tekst”

Dodaj akcję **Tekst** i zbuduj w niej jedną linię z czterech niebieskich kafelków
przedzielonych pionową kreską `|`, bez spacji:

```
[Bieżąca data]|[Kwota]|[Sprzedawca]|[Karta]
```

- **Bieżąca data**: kafelek z paska nad klawiaturą. Stuknij go w polu i ustaw
  *Format daty: ISO 8601* oraz włącz *Uwzględnij godzinę* (dzięki godzinie dwie
  identyczne płatności tego samego dnia nie zostaną uznane za jedną).
- **Kwota**, **Sprzedawca**, **Karta**: za każdym razem wstaw kafelek **Wejście skrótu**,
  stuknij go w polu i wybierz odpowiednie pole transakcji.
- Znak `|` na polskiej klawiaturze: **123** → **#+=**.

### 4. Akcja „Dołącz na końcu pliku tekstowego”

1. Dodaj ją pod akcją **Tekst** (jako tekst: wynik akcji **Tekst**).
2. Folder: stuknij go i wybierz **Na moim iPhonie → Wydatki** → **Otwórz**.
   Okno wybiera **folder**, więc pliki w nim są wyszarzone. To normalne.
3. Ścieżka pliku: `wallet.txt` (plik utworzy się sam przy pierwszej płatności).
4. Rozwiń akcję i włącz **Nowy wiersz**.
5. Zapisz automatyzację.

Przykładowa linia w pliku:

```
2026-12-10T12:34:56+01:00|12,50 zł|BIEDRONKA 1234|Visa mBank
```

## Codzienne użycie

Otwórz Wydatki → **Wallet** → wybierz `Na moim iPhonie/Wydatki/wallet.txt`.
Aplikacja pokaże, ile płatności dodała. Te bez kategorii przypisz raz ręcznie,
a aplikacja zapamięta sprzedawcę na przyszłość.

Plik rośnie, ale bardzo powoli (ok. 70 bajtów na płatność). Możesz go co jakiś czas
usunąć w aplikacji Pliki po imporcie; skrót utworzy nowy.

## Ograniczenia

- Łapie tylko płatności **Apple Pay**. BLIK, przelewy, płatności fizyczną kartą
  i polecenia zapłaty trzeba dodać ręcznie albo importem z banku (w planach).
- Według zgłoszeń użytkowników wyzwalacz bywa zawodny: czasem nie zdąży się wykonać,
  a czasem uruchamia się przy odrzuconej płatności. Warto od czasu do czasu porównać
  dane z historią w banku.
- Import jest możliwy tylko na iPhonie (tam jest plik). Na PC płatności pojawią się
  po synchronizacji.
