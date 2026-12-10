# Skrót iOS: płatność w Apple Wallet → wydatek w aplikacji

Po każdej płatności kartą z Apple Wallet iPhone dopisuje jedną linię do pliku w OneDrive.
Aplikacja przy synchronizacji wczytuje te linie, dodaje je jako wydatki, przypisuje
kategorie według reguł i czyści plik.

## Wymagania

- iOS 17 lub nowszy
- Aplikacja OneDrive na iPhonie, zalogowana tym samym kontem
- Synchronizacja włączona w aplikacji Wydatki (Ustawienia → OneDrive → hasło).
  Przy pierwszym ustawieniu hasła aplikacja tworzy plik
  `OneDrive/Aplikacje/<nazwa aplikacji>/inbox/wallet.txt`.
  Folder w `Aplikacje` ma nazwę aplikacji zarejestrowanej w Microsoft Entra (np. „Wydatki”).

## Konfiguracja (jednorazowo, ok. 3 minuty)

1. Otwórz **Skróty** → zakładka **Automatyzacja** (na dole ekranu, nie „Skróty” ani „Galeria”)
   → **+** / **Nowa automatyzacja** → przewiń listę wyzwalaczy do **Portfel** (iOS 26 i nowsze)
   albo **Transakcja** (iOS 17–18). W iOS 26+ wybierz zdarzenie po płatności kartą.

   > Uwaga: akcje Portfela, które widać przy dodawaniu akcji do skrótu („Otwórz kartę”,
   > „Poproś o płatność”, „Wyślij płatność”), to coś innego. Potrzebny jest **wyzwalacz
   > automatyzacji**, który uruchamia się sam po płatności.
2. Wybierz karty, które mają być śledzone, i zostaw zaznaczone **wszystkie** kategorie sprzedawców
   (użytkownicy zgłaszają, że przy zawężeniu kategorii automatyzacja przestaje się uruchamiać).
3. Zaznacz **Uruchom natychmiast** (bez pytania) → **Dalej** → **Nowy pusty skrót**.
4. Dodaj akcję **Tekst** i wpisz (zmienne wstawiasz z paska nad klawiaturą):

   ```
   [Bieżąca data]|[Kwota]|[Sprzedawca]|[Karta lub bilet]
   ```

   - **Bieżąca data**: stuknij zmienną → *Format daty: ISO 8601* i włącz *Uwzględnij godzinę*.
     Dzięki godzinie dwie identyczne płatności tego samego dnia nie zostaną uznane za duplikat.
   - **Kwota**, **Sprzedawca**, **Karta lub bilet**: zmienne z *Wejścia skrótu* (Transakcja).
   - Separatorem jest znak `|` (pionowa kreska), bez spacji wokół.

5. Dodaj akcję **Dołącz do pliku tekstowego** (*Append to Text File*):
   - Tekst: wynik akcji **Tekst**
   - Plik: wybierz w OneDrive `Aplikacje/<nazwa>/inbox/wallet.txt`
   - **Nowy wiersz**: włączone
6. Zapisz automatyzację.

Przykładowa zapisana linia:

```
2026-12-10T12:34:56+01:00|12,50 zł|BIEDRONKA 1234|Visa mBank
```

## Sprawdzenie

Zapłać czymś drobnym Apple Payem, otwórz aplikację OneDrive i zajrzyj do `inbox/wallet.txt`.
Potem otwórz Wydatki: transakcja powinna pojawić się po synchronizacji (ikona ☁ u góry).
Jeśli nie ma kategorii, przypisz ją raz. Aplikacja zapamięta sprzedawcę i następnym razem zrobi to sama.

## Ograniczenia i bezpieczeństwo

- Łapie tylko płatności **Apple Pay** (telefon, prawdopodobnie też zegarek). BLIK, przelewy,
  płatności fizyczną kartą i polecenia zapłaty trzeba dodać ręcznie albo importem z banku
  (w planach: import CSV).
- Plik `wallet.txt` **nie jest szyfrowany**: przez chwilę leżą w nim kwota, sprzedawca
  i nazwa karty. Aplikacja czyści go przy każdej synchronizacji. Pozostałe dane w OneDrive
  są szyfrowane.
- Jeśli akcja „Dołącz do pliku tekstowego” nie widzi OneDrive, upewnij się, że OneDrive jest
  włączony w aplikacji **Pliki** (Przeglądaj → … → Edytuj → OneDrive).
