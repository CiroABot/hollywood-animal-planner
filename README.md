# Hollywood Animal Planner — Custom Fork

A customized fork of Hollywood Animal Planner built on top of oleksii-lukin's fork. For full base documentation, features, and original setup instructions, please refer to the original repository.

## What's New in This Version

* One-Click Code Tag Exclusion: Added an Exclude Code button in the Script Generator's Excluded header (and integrated Code-banned tags into the From Save preset) so forbidden Alliance Code tags are automatically excluded from generation.
* Stale Tags in Release Plan: Updated Release Plan slot generation (Generate and Generate all 9) to respect the Exclude Stale Tags filter.
* Full Plot Tags on Release Plan Cards: Removed the 5-tag truncation (+N) on Film cards so all plot tags are visible at a glance.
* Top 3 Advertisers & Holidays on Cards: Replaced demographic labels on Release Plan cards with each film's top 3 matching ad agencies and top 3 release holidays.
* Wider Tag Selector Grid: Adjusted the tag selector layout from 4 columns to 3 columns on desktop so longer category headers (like SUPPORTING CHARACTER) and + buttons fit cleanly without clipping.
* Local AI Movie Title Generator (Optional): Added a 🎲 button (and automatic title generation) on Release Plan cards powered by a local OpenAI-compatible LLM server (such as LM Studio), automatically avoiding duplicate titles already present on your Board or Release Plan.

## Running Locally

Running locally is recommended if you want to use the optional LM Studio title generator (modern browsers block https:// websites from connecting to http://localhost:1234).
1. Make sure Node.js 24+ is installed from nodejs.org.
2. Go to the Releases section on the right side of this repository and download Source code (zip) from the latest release.
3. Extract the ZIP archive to a folder on your computer.
4. Double-click start-planner.bat inside the extracted folder.
	* On the first launch, it will automatically install dependencies (npm install) and open http://localhost:5173 in your default browser.
	* Keep the terminal window open while using the planner. 


## Setting Up the Optional AI Title Generator (LM Studio)

The title generator works completely offline with zero impact if no LLM is running—if no local server is detected, scripts simply keep standard default names. To enable AI-generated Golden Age movie titles:
1. Download a lightweight model in LM Studio (Qwen2.5-1.5B-Instruct-GGUF Q4_K_M worked like a charm for me).
2. Go to the Developer tab in LM Studio and click Start Server on default port 1234 (http://localhost:1234).
3. Enable CORS in LM Studio's server settings so the web app can communicate with localhost:1234.
4. Click 🎲 next to any title on the Release Plan tab (or generate new slots) to create unique titles tailored to your script's tags.


## AI Disclosure

The custom additions, UI/CSS adjustments, and local LLM integration in this fork were developed and debugged with the assistance of an AI coding assistant.
