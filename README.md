# Bedriva 🚗

**Bedriva** is a designated-driver mobile app built with **Expo + React Native**. It allows users to request available drivers to drive their cars in situations where they are unable to do so themselves. The app provides a seamless way to request, track, and manage rides safely and efficiently.

---

## Features

- **Request a Driver:** Users can input pickup location, destination, and preferred pickup time to request a driver.
- **Driver Matching:** The system finds nearby available drivers and displays them in a modern interface.
- **Trip History:** Users can view past trips, including driver details, vehicle, date, time, and fee.
- **Responsive UI:** Modern, gold-dark themed user interface using `styled-components`.
- **Local Storage:** Saves requests and trips using React Native storage (AsyncStorage or equivalent).
- **Error Handling:** Handles unavailable screens and loading states gracefully.

---

## Tech Stack

- **Frontend:** React Native (Expo)
- **Navigation:** React Navigation (Stack & Tab)
- **State Management:** React `useState` and `useEffect`
- **Storage:** AsyncStorage for storing requests and trip history
- **Styling:** `styled-components` for modern, responsive design
- **API/Services:** Custom services to fetch drivers and handle requests

---

## Installation

1. **Clone the repository**

```bash
git clone https://github.com/your-username/bedriva.git
cd bedriva
Install dependencies

npm install
# or
yarn install


Start the Expo development server

npx expo start


Run on device or simulator

iOS: Press i in the terminal

Android: Press a in the terminal

Or scan the QR code with the Expo Go app

Folder Structure
bedriva/
├── assets/               # Images, icons, fonts
├── components/           # Reusable UI components (Input, Button, DriverCard)
├── navigation/           # Navigation setup (Stack & Tab)
├── screens/              # All app screens (RequestDriver, DriverMatch, TripHistory, NotFound)
├── services/             # API calls and driver matching logic
├── types/                # TypeScript interfaces/types
├── App.tsx               # Entry point
└── package.json

Screens

Request Driver Screen: Allows users to input pickup location, destination, and time.

Driver Match Screen: Shows a list of available drivers with details in a card format.

Trip History Screen: Displays past trips with driver, vehicle, date, time, and fee.

Not Found Screen: Shown for invalid routes/screens.

Styling & Theme

Primary color: Gold #FFD700

Dark background: #1E1E1E

Accent/Dark gold: #B8860B

Font & UI: Modern, responsive using styled-components

Contributing

Contributions are welcome! Feel free to submit a PR or open an issue for improvements, bug fixes, or new features.

License

This project is licensed under the MIT License.

Screenshots

(Optional: Add screenshots of your app here to show your UI)

Made with ❤️ by Haust