// Settings for the AC remote transmitter. Change them here, then upload again.
#pragma once

// GPIO the IR LED (or IR transmitter module "S"/"DAT" pin) is wired to.
#define IR_LED_PIN 4

// GPIO the IR receiver (VS1838B / KY-022) "OUT" pin is wired to.
// The receiver is optional: it lets the app detect your remote's protocol
// and follow changes you make with the original remote.
// Set to -1 if you did not connect a receiver.
#define IR_RECV_PIN 14

// Name on the network: the app opens at http://amcor.local
#define DEVICE_NAME "amcor"

// Wi-Fi network the transmitter opens on first start, to choose your home Wi-Fi.
#define SETUP_AP_NAME "Amcor-Remote-Setup"

// Protocol used until you pick or detect another one in the app.
#define DEFAULT_PROTOCOL "AMCOR"

// Temperature range shown in the app (Celsius).
#define MIN_TEMP 16
#define MAX_TEMP 30

// Hold the BOOT button while powering on (3 seconds) to forget the saved Wi-Fi.
#define WIFI_RESET_PIN 0

#define FIRMWARE_VERSION "1.0.0"
