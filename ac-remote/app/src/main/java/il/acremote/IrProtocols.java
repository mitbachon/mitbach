package il.acremote;

import java.util.ArrayList;
import java.util.List;

/**
 * Builds infrared timing patterns for air conditioner remotes.
 *
 * Pure Java (no Android classes) so it can be unit tested anywhere.
 * The encodings are ported from the open-source IRremoteESP8266 library
 * (ir_Amcor.cpp, ir_Coolix.cpp, ir_Gree.cpp, LGPL-2.1).
 */
public final class IrProtocols {

    private IrProtocols() {}

    /** Carrier frequency used by all supported protocols. */
    public static final int CARRIER_HZ = 38000;

    // Common modes used by the UI.
    public static final int MODE_COOL = 0;
    public static final int MODE_HEAT = 1;
    public static final int MODE_FAN = 2;
    public static final int MODE_DRY = 3;
    public static final int MODE_AUTO = 4;

    // Common fan speeds used by the UI.
    public static final int FAN_AUTO = 0;
    public static final int FAN_LOW = 1;
    public static final int FAN_MED = 2;
    public static final int FAN_HIGH = 3;

    // Protocols.
    public static final int PROTO_AMCOR = 0;
    public static final int PROTO_COOLIX = 1;
    public static final int PROTO_GREE = 2;

    public static int minTemp(int protocol) {
        return protocol == PROTO_COOLIX ? 17 : 16;
    }

    public static int maxTemp(int protocol) {
        return 30;
    }

    /** Microsecond mark/space durations, starting with a mark. */
    public static final class Timings {
        private final List<Integer> items = new ArrayList<>();
        private boolean lastIsMark = false;

        void mark(int us) {
            if (us <= 0) return;
            if (!items.isEmpty() && lastIsMark) {
                items.set(items.size() - 1, items.get(items.size() - 1) + us);
            } else {
                items.add(us);
            }
            lastIsMark = true;
        }

        void space(int us) {
            if (us <= 0 || items.isEmpty()) return;
            if (!lastIsMark) {
                items.set(items.size() - 1, items.get(items.size() - 1) + us);
            } else {
                items.add(us);
            }
            lastIsMark = false;
        }

        void data(int oneMark, int oneSpace, int zeroMark, int zeroSpace,
                  long value, int nbits, boolean msbFirst) {
            for (int i = 0; i < nbits; i++) {
                int bitIndex = msbFirst ? nbits - 1 - i : i;
                if (((value >>> bitIndex) & 1L) != 0) {
                    mark(oneMark);
                    space(oneSpace);
                } else {
                    mark(zeroMark);
                    space(zeroSpace);
                }
            }
        }

        /** Same text form the IRremoteESP8266 unit tests use, e.g. "m8200s4200...". */
        public String toDebugString() {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < items.size(); i++) {
                sb.append(i % 2 == 0 ? 'm' : 's').append(items.get(i));
            }
            return sb.toString();
        }

        /** Pattern for ConsumerIrManager.transmit(): ends on a mark. */
        public int[] toPattern() {
            int n = items.size();
            if (n % 2 == 0) n--;  // drop the trailing gap
            int[] out = new int[n];
            for (int i = 0; i < n; i++) out[i] = items.get(i);
            return out;
        }
    }

    /** Builds the pattern for the given state. */
    public static Timings build(int protocol, boolean power, int mode, int fan, int temp) {
        switch (protocol) {
            case PROTO_COOLIX: return coolixTimings(coolixState(power, mode, fan, temp));
            case PROTO_GREE: return greeTimings(greeState(power, mode, fan, temp));
            case PROTO_AMCOR:
            default: return amcorTimings(amcorState(power, mode, fan, temp));
        }
    }

    public static int clamp(int v, int lo, int hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    // ------------------------------------------------------------------ Amcor
    // Remotes TAC-444 / TAC-495, A/C ADR-853H. 64 bits, LSB first, sent twice.

    static final int AMCOR_HDR_MARK = 8200;
    static final int AMCOR_HDR_SPACE = 4200;
    static final int AMCOR_ONE_MARK = 1500;
    static final int AMCOR_ZERO_MARK = 600;
    static final int AMCOR_ONE_SPACE = AMCOR_ZERO_MARK;
    static final int AMCOR_ZERO_SPACE = AMCOR_ONE_MARK;
    static final int AMCOR_FOOTER_MARK = 1900;
    static final int AMCOR_GAP = 34300;

    public static int[] amcorState(boolean power, int mode, int fan, int temp) {
        int m;
        switch (mode) {
            case MODE_COOL: m = 0b001; break;
            case MODE_HEAT: m = 0b010; break;
            case MODE_FAN: m = 0b011; break;
            case MODE_DRY: m = 0b100; break;
            default: m = 0b101; break;  // auto
        }
        int f;
        switch (fan) {
            case FAN_LOW: f = 0b001; break;
            case FAN_MED: f = 0b010; break;
            case FAN_HIGH: f = 0b011; break;
            default: f = 0b100; break;  // auto
        }
        int t = clamp(temp, 12, 32);
        int[] s = new int[8];
        s[0] = 0x01;
        s[1] = (m & 0x7) | ((f & 0x7) << 4);
        s[2] = (t & 0x3F) << 1;
        s[5] = (power ? 0x3 : 0xC) << 4;
        s[6] = (mode == MODE_FAN ? 0b11 : 0) << 6;  // "Vent"
        s[7] = amcorChecksum(s);
        return s;
    }

    static int amcorChecksum(int[] s) {
        int sum = 0;
        for (int i = 0; i < 7; i++) sum += (s[i] >> 4) + (s[i] & 0xF);
        return sum & 0xFF;
    }

    public static Timings amcorTimings(int[] state) {
        Timings t = new Timings();
        for (int r = 0; r < 2; r++) {  // kAmcorDefaultRepeat = 1
            t.mark(AMCOR_HDR_MARK);
            t.space(AMCOR_HDR_SPACE);
            for (int b : state) {
                t.data(AMCOR_ONE_MARK, AMCOR_ONE_SPACE, AMCOR_ZERO_MARK, AMCOR_ZERO_SPACE,
                        b, 8, false);
            }
            t.mark(AMCOR_FOOTER_MARK);
            t.space(AMCOR_GAP);
        }
        return t;
    }

    // ----------------------------------------------------------------- Coolix
    // Midea / Coolix family (many rebadged units). 24 bits, each byte followed
    // by its inverse, MSB first, sent twice.

    static final int COOLIX_TICK = 276;
    static final int COOLIX_BIT_MARK = 2 * COOLIX_TICK;
    static final int COOLIX_ONE_SPACE = 6 * COOLIX_TICK;
    static final int COOLIX_ZERO_SPACE = 2 * COOLIX_TICK;
    static final int COOLIX_HDR_MARK = 17 * COOLIX_TICK;
    static final int COOLIX_HDR_SPACE = 16 * COOLIX_TICK;
    static final int COOLIX_MIN_GAP = 19 * COOLIX_TICK;
    public static final int COOLIX_OFF = 0xB27BE0;

    static final int[] COOLIX_TEMP_MAP = {
        0b0000, 0b0001, 0b0011, 0b0010, 0b0110, 0b0111, 0b0101,
        0b0100, 0b1100, 0b1101, 0b1001, 0b1000, 0b1010, 0b1011
    };  // 17C .. 30C

    public static int coolixState(boolean power, int mode, int fan, int temp) {
        if (!power) return COOLIX_OFF;
        int m;
        int tempCode = COOLIX_TEMP_MAP[clamp(temp, 17, 30) - 17];
        switch (mode) {
            case MODE_COOL: m = 0b00; break;
            case MODE_DRY: m = 0b01; break;
            case MODE_HEAT: m = 0b11; break;
            case MODE_FAN: m = 0b01; tempCode = 0b1110; break;  // fan = dry + special temp
            default: m = 0b10; break;  // auto
        }
        int f;
        if (mode == MODE_AUTO || mode == MODE_DRY) {
            f = 0b000;  // these modes only allow "auto0"
        } else {
            switch (fan) {
                case FAN_LOW: f = 0b100; break;
                case FAN_MED: f = 0b010; break;
                case FAN_HIGH: f = 0b001; break;
                default: f = 0b101; break;
            }
        }
        int sensor = 0x1F;  // "ignore" sensor temperature
        return (0xB2 << 16) | (f << 13) | (sensor << 8) | (tempCode << 4) | (m << 2);
    }

    public static Timings coolixTimings(int data) {
        Timings t = new Timings();
        for (int r = 0; r < 2; r++) {  // kCoolixDefaultRepeat = 1
            t.mark(COOLIX_HDR_MARK);
            t.space(COOLIX_HDR_SPACE);
            for (int shift = 16; shift >= 0; shift -= 8) {
                int seg = (data >> shift) & 0xFF;
                t.data(COOLIX_BIT_MARK, COOLIX_ONE_SPACE, COOLIX_BIT_MARK, COOLIX_ZERO_SPACE,
                        seg, 8, true);
                t.data(COOLIX_BIT_MARK, COOLIX_ONE_SPACE, COOLIX_BIT_MARK, COOLIX_ZERO_SPACE,
                        seg ^ 0xFF, 8, true);
            }
            t.mark(COOLIX_BIT_MARK);
            t.space(COOLIX_MIN_GAP);
        }
        t.space(100000);  // kDefaultMessageGap
        return t;
    }

    // ------------------------------------------------------------------- Gree
    // Gree family (YAW1F remote). 64 bits in two blocks, LSB first.

    static final int GREE_HDR_MARK = 9000;
    static final int GREE_HDR_SPACE = 4500;
    static final int GREE_BIT_MARK = 620;
    static final int GREE_ONE_SPACE = 1600;
    static final int GREE_ZERO_SPACE = 540;
    static final int GREE_MSG_SPACE = 19980;

    public static int[] greeState(boolean power, int mode, int fan, int temp) {
        int m;
        switch (mode) {
            case MODE_COOL: m = 1; break;
            case MODE_DRY: m = 2; break;
            case MODE_FAN: m = 3; break;
            case MODE_HEAT: m = 4; break;
            default: m = 0; break;  // auto
        }
        int f;
        switch (fan) {
            case FAN_LOW: f = 1; break;
            case FAN_MED: f = 2; break;
            case FAN_HIGH: f = 3; break;
            default: f = 0; break;
        }
        if (m == 2) f = 1;  // dry is locked to fan 1
        int c = clamp(temp, 16, 30);
        if (m == 0) c = 25;  // auto is locked to 25C
        int[] s = new int[8];
        s[0] = (m & 0x7) | ((power ? 1 : 0) << 3) | ((f & 0x3) << 4);
        s[1] = (c - 16) & 0xF;
        s[2] = (1 << 5)                    // light on
             | ((power ? 1 : 0) << 6);     // "ModelA" bit for YAW1F remotes
        s[3] = 5 << 4;
        s[5] = 4 << 3;
        s[7] = greeChecksum(s) << 4;
        return s;
    }

    static int greeChecksum(int[] s) {
        int sum = 10;
        for (int i = 0; i < 4; i++) sum += s[i] & 0xF;
        for (int i = 4; i < 7; i++) sum += s[i] >> 4;
        return sum & 0xF;
    }

    public static Timings greeTimings(int[] state) {
        Timings t = new Timings();
        t.mark(GREE_HDR_MARK);
        t.space(GREE_HDR_SPACE);
        for (int i = 0; i < 4; i++) {
            t.data(GREE_BIT_MARK, GREE_ONE_SPACE, GREE_BIT_MARK, GREE_ZERO_SPACE, state[i], 8, false);
        }
        t.data(GREE_BIT_MARK, GREE_ONE_SPACE, GREE_BIT_MARK, GREE_ZERO_SPACE, 0b010, 3, false);
        t.mark(GREE_BIT_MARK);
        t.space(GREE_MSG_SPACE);
        for (int i = 4; i < 8; i++) {
            t.data(GREE_BIT_MARK, GREE_ONE_SPACE, GREE_BIT_MARK, GREE_ZERO_SPACE, state[i], 8, false);
        }
        t.mark(GREE_BIT_MARK);
        t.space(GREE_MSG_SPACE);
        return t;
    }
}
