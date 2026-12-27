# TripFit India

React, Leaflet, Express and Supabase PostgreSQL travel planner. Requires Node.js 24.

## Run on Windows

```powershell
cd D:\freelancing\TripFit
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd start
```

Open http://localhost:3000. After setup only the last command is needed.
For development run npm.cmd run dev in another terminal while the API is running.

## Deploy on Vercel

Import the project root using the Vite preset with Node 24.x, npm run build and dist, or run npx vercel from this folder for a preview. The api directory exposes cities, plans and destinations. Only local development needs server.js. Supabase PostgreSQL provides the catalogue and account storage. The local SQLite file is kept as a backup.

Set TRIPFIT_GEOAPIFY_KEY as a server environment variable in Preview and Production for live search and sights. Redeploy after changes. Previously selected external cities need to be reselected after key rotation. Without a key the local catalogue works offline.

The API allows 120 requests per IP per minute per running instance. For a shared limit across instances configure Vercel Firewall for /api/ and set a provider quota. Verify the preview by opening /api/destinations and running the demo below.

## Location and sightseeing data

Use Plan a route to select two Indian towns or cities. Explore filters 54 sample destinations across all 36 Indian states and union territories. By default it uses the starting state. Select a destination state for statewide trips, or check Within 50 km for a strict estimated one-way limit. A selected state and type also apply to nearby results. The local country-state-city dataset (GPL-3.0) includes 4,242 entries for India. Eight Maharashtra destinations use the original sample data in destinations.js. Other featured locations have illustrative stops. Unlisted sights appear as free time without entry costs.

For additional locations and nearby places, create a separate TripFit project at https://myprojects.geoapify.com/ and use a fresh key. Copy .env.example to .env and fill TRIPFIT_GEOAPIFY_KEY locally. Restart npm.cmd start. Never commit .env or put the key in React. Searches of three or more characters send the query to Geoapify when configured. Named trips request nearby places by destination coordinates. Explore uses sample stops to limit API calls. If the service fails the app falls back to local data. Leaflet loads OpenStreetMap tiles online. The line connects city coordinates and does not show driving directions.

## Estimates

Pune bus and cab trips to the original eight retain sample fares. Elsewhere surface distances are estimated as 1.25 times great-circle distance. Bus and train fares use ₹1.80 and ₹1.20 per km per person one way with minimums of ₹80 and ₹100. Flights use ₹2,500 plus ₹3 per km. Cabs cost ₹26 per one-way km for a round trip with a ₹1,500 minimum per four passengers. Rooms sleep two and budget rooms cost 75% of standard rates. Accommodation is counted for every night, including transit. New sights assume ₹100 per person, 90 minutes and sample hours. Transport availability, timetables, tickets and actual opening hours are not verified.

## Demo

Search Pune to Alibaug for four travellers, two days, budget rooms, bus and ₹12,000. Expect ₹11,700 total and ₹300 remaining. Add the plan to comparison, change group size and search again. Try Delhi to Jaipur by train and expand the itinerary.


## Supabase

The TripFit project in Mumbai is configured in supabase-config.js with a publishable key. Never put a service role key in this file. The SQL migration in supabase/migrations is already applied. Run it only for a new empty project. Express caches the eight original destination records with their attractions for one minute and uses the bundled catalogue if offline. The X-TripFit-Catalogue response header identifies the source. Additional featured trips and city search remain in india.js and the city library.

Sign in to access the planner. The session lasts for the browser tab. Live API checks require a valid Supabase user access token in TRIPFIT_TEST_TOKEN. Create an account through Sign in and confirm your email if prompted. Signed-in searches store the top result in History. Save trip keeps a separate snapshot. Use My trips to reopen or remove either entry. Postgres row-level security limits each user to their own entries. Set the Supabase Auth Site URL to your intended frontend before using confirmation links in a hosted deployment.

## Weather and AI travel tips

Add OPENWEATHER_KEY and OPENROUTER_KEY to the local .env file and restart Express. Use the same server-side variable names on a hosting provider. Do not use VITE_ prefixes. The /api/insights endpoint accepts a destination ID and kind (weather or tips). The tips request also takes days and transport.

Single plans load current OpenWeather conditions in Celsius. Explore cards load them on demand. Get AI travel tips sends the destination, state, duration, travel mode and available current weather to OpenRouter using nvidia/nemotron-3.5-lightning:free. No account details or saved history are sent. Suggestions never change costs or schedules. Results are cached in memory for ten minutes per server instance. If a service is unavailable, the planner stays usable. Reopening a saved trip requests fresh conditions rather than storing weather in the itinerary.


## City sights and roadside stops

Explore defaults to City sights. Select a city to browse named attractions from Geoapify within its mapped boundary. Use State & nearby for regional plans. In Plan a route, Personal includes own car and cab. Public transport includes train, bus and flight. Own-car round-trip fuel is estimated at ₹8/km for every four people, excluding tolls. Personal routes request driving directions and show optional sights within 5 km of the road, excluding the immediate endpoints. Proximity is straight-line distance to the route, not driving distance to the attraction. Click Add to route through up to 12 stops. Visits default to 60 minutes and ₹100 per person. Edit either value to recalculate. The direct outbound route estimates the return leg. Run node checks/route.mjs with the server on port 3001 to test live routing. Results load in batches. Use Load more attractions if available. Coverage depends on Geoapify.


