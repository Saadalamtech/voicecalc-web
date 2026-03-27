VoiceCalc — Speech-to-Text Calculator

VoiceCalc is a minimal and modern calculator that integrates speech recognition with traditional input methods. It enables users to perform calculations using voice commands or a manual interface, with support for both real-time and controlled evaluation modes.

Live Demo
https://saadalamtech.github.io/voicecalc/

Overview
The application is designed to provide a simple and efficient calculation experience while exploring the integration of voice-based interaction in web applications. It supports both continuous evaluation during speech input and delayed evaluation based on user-defined triggers.

Features

Voice Input
Start and stop speech recognition using a microphone control.
Supports natural language expressions such as “twelve plus five”, “100 divided by 4”, and “twenty times three”.
Includes two calculation modes:
Sequential mode for real-time evaluation.
On-complete mode for evaluation after trigger commands such as “equals” or “result”.

Manual Input
Standard calculator interface with basic arithmetic operations.
Keyboard support including numeric keys (0–9), operators (+, −, ×, ÷), Enter for evaluation, Backspace for deletion, and Escape for clearing input.

Interface and Design
Clean and minimal layout.
Light and dark mode support.
Visual feedback during speech input.
Smooth transitions and interaction states.
Focus on readability and usability.

Technology Stack
HTML for structure.
CSS for layout and styling.
JavaScript for application logic.
Web Speech API for speech recognition.

Working
Speech input is captured using the browser’s speech recognition capabilities and converted into text. The text is then processed and transformed into a mathematical expression.

In sequential mode, the expression is evaluated continuously as input is received. In on-complete mode, evaluation is triggered only after specific keywords.

Manual input follows a standard event-driven approach, updating the expression and result dynamically.

Learnings
Implementing speech-based interaction in web applications.
Parsing and interpreting natural language input.
Managing real-time and event-driven state transitions.
Designing a minimal and functional user interface.
Integrating multiple input methods within a single system.

Future Improvements
Improved parsing for more complex expressions.
Support for additional languages in speech input.
Calculation history and session tracking.
Enhanced mobile responsiveness.

License
This project is available under the MIT License.

