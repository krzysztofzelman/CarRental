# CarRental

## F5 w Visual Studio Community

1. Otwórz `CarRental.slnx` w Visual Studio. Poczekaj na załadowanie obu projektów i przywrócenie pakietów.
2. Na pasku wybierz **Debug** i **Any CPU**. Rozwiń listę projektów startowych obok zielonej strzałki i wybierz **CarRental - API + Angular**.
3. Naciśnij **F5**. Po kompilacji i sprawdzeniu gotowości aplikacji Chrome otworzy [dashboard](http://127.0.0.1:4200/dashboard). **Shift+F5** zatrzyma API i serwer Angulara. Otwartą kartę Chrome można zamknąć samodzielnie.

Jeżeli profil jest niewidoczny, kliknij prawym przyciskiem rozwiązanie w Eksploratorze rozwiązań i wybierz **Konfiguruj projekty startowe** (*Configure Startup Projects*). Wybierz uruchamianie wielu projektów i sprawdź ustawienia z pliku [CarRental.slnLaunch](CarRental.slnLaunch).

| Projekt | Akcja | Cel debugowania |
| --- | --- | --- |
| CarRental.Api | Uruchom (Start) | CarRental HTTP |
| CarRental.Angular | Uruchom (Start) | Angular + Chrome |

Oba procesy działają pod kontrolą debuggera. Aby sprawdzić C#, po otwarciu strony ustaw **F9** w `CarsController.GetStatistics()` na `return Ok(totalCars);`, odśwież dashboard i sprawdź `totalCars` w oknie zmiennych lokalnych. **F5** wznawia wykonanie. Punkty przerwania w akcjach GET mogą zatrzymać także kontrolę gotowości przed otwarciem Chrome.

### Kalkulator kosztów wynajmu

Po uruchomieniu aplikacji wybierz **Wynajmy** (*Rentals*). Wpisz cenę za dobę w PLN, liczbę dni wynajmu i liczbę dni spóźnienia (domyślnie 0). Kliknij **Oblicz**, aby zobaczyć koszt wynajmu, kaucję, początkową wpłatę, karę za spóźniony zwrot i ostateczny koszt. Aby prześledzić obliczenia w C#, ustaw punkt przerwania w wybranej metodzie `PricingService` przed kliknięciem przycisku.

### Jak działa start

- Potrzebne są składniki Visual Studio dla ASP.NET i programowania w sieci Web, Node.js i JavaScript/TypeScript, SDK .NET 10 lub nowsze z runtime .NET 10, Node.js zgodny z Angular CLI, npm i Chrome. Pierwsze przywrócenie SDK projektu JavaScript wymaga dostępu do NuGet. Przy braku Angular CLI projekt uruchamia `npm ci`.
- Projekt `.esproj` wywołuje `npm run build`. Skrypt `serve-dist.mjs` serwuje wynik kompilacji na `http://127.0.0.1:4200` i przekazuje `/Cars` oraz `/Pricing` do `http://127.0.0.1:5133`. Dzięki temu ścieżka `Nauka C#` działa bez Vite. Po zmianach frontendu zatrzymaj sesję i uruchom ją ponownie.
- Visual Studio odczytuje cel Node z `CarRental.Angular/.vscode/launch.json`. Uruchamia go samodzielnie, bez VS Code. Skrypt `CarRental.Angular/scripts/f5.mjs` sprawdza wolne porty przed kompilacją w trybie Debug. Przed otwarciem Chrome czeka do 90 s na API, stronę i prawidłowe dane z obu zapytań dashboardu przez proxy. Jeśli port jest zajęty, zatrzymaj poprzednią sesję i nie uruchamiaj ostatniej udanej kompilacji po błędzie.
- Visual Studio Community i VS Code uruchamiają API z katalogu `CarRental.Api`. Oba profile F5 korzystają z tej samej bazy SQLite `CarRental.Api/carrental.db`. Usunięcie katalogu `.vs` nie wpływa na dane.

## Alternatywa w Visual Studio Code

Otwórz katalog główny repozytorium i wybierz **CarRental** w panelu uruchamiania i debugowania. Przed zmianą IDE zatrzymaj działającą sesję, ponieważ oba profile używają tych samych portów.
