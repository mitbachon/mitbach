package il.acremote;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;

import org.junit.Test;

/** Reference signals copied from the IRremoteESP8266 unit tests. */
public class IrProtocolsTest {

    private static final String AMCOR_REF =
            "m8200s4200m1500s600m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m1500s60" +
            "0m600s1500m600s1500m600s1500m600s1500m600s1500m1500s600m600s1500m600s1500m1500s600m1500s60" +
            "0m600s1500m1500s600m1500s600m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s150" +
            "0m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s150" +
            "0m600s1500m600s1500m600s1500m600s1500m600s1500m1500s600m1500s600m600s1500m600s1500m600s150" +
            "0m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m1500s600m600s150" +
            "0m600s1500m1500s600m600s1500m600s1500m600s1500m1900s34300m8200s4200m1500s600m600s1500m600s" +
            "1500m600s1500m600s1500m600s1500m600s1500m600s1500m1500s600m600s1500m600s1500m600s1500m600s" +
            "1500m600s1500m1500s600m600s1500m600s1500m1500s600m1500s600m600s1500m1500s600m1500s600m600s" +
            "1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s" +
            "1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s" +
            "1500m600s1500m1500s600m1500s600m600s1500m600s1500m600s1500m600s1500m600s1500m600s1500m600s" +
            "1500m600s1500m600s1500m600s1500m600s1500m1500s600m600s1500m600s1500m1500s600m600s1500m600s" +
            "1500m600s1500m1900s34300";

    private static final String COOLIX_ZERO_REF =
            "m4692s4416m552s552m552s552m552s552m552s552m552s552m552s552m552s552m552s552m552s1656m552s16" +
            "56m552s1656m552s1656m552s1656m552s1656m552s1656m552s1656m552s552m552s552m552s552m552s552m5" +
            "52s552m552s552m552s552m552s552m552s1656m552s1656m552s1656m552s1656m552s1656m552s1656m552s1" +
            "656m552s1656m552s552m552s552m552s552m552s552m552s552m552s552m552s552m552s552m552s1656m552s" +
            "1656m552s1656m552s1656m552s1656m552s1656m552s1656m552s1656m552s5244m4692s4416m552s552m552s" +
            "552m552s552m552s552m552s552m552s552m552s552m552s552m552s1656m552s1656m552s1656m552s1656m55" +
            "2s1656m552s1656m552s1656m552s1656m552s552m552s552m552s552m552s552m552s552m552s552m552s552m" +
            "552s552m552s1656m552s1656m552s1656m552s1656m552s1656m552s1656m552s1656m552s1656m552s552m55" +
            "2s552m552s552m552s552m552s552m552s552m552s552m552s552m552s1656m552s1656m552s1656m552s1656m" +
            "552s1656m552s1656m552s1656m552s1656m552s105244";

    private static final String GREE_REF =
            "m9000s4500m620s540m620s1600m620s540m620s540m620s1600m620s540m620s540m620s540m620s540m620s5" +
            "40m620s1600m620s540m620s1600m620s1600m620s540m620s540m620s540m620s1600m620s1600m620s540m62" +
            "0s1600m620s540m620s1600m620s540m620s540m620s540m620s540m620s1600m620s1600m620s1600m620s160" +
            "0m620s540m620s540m620s1600m620s540m620s19980m620s540m620s540m620s540m620s540m620s1600m620s" +
            "540m620s540m620s1600m620s1600m620s1600m620s540m620s1600m620s540m620s1600m620s540m620s1600m" +
            "620s1600m620s540m620s1600m620s1600m620s540m620s540m620s1600m620s1600m620s1600m620s1600m620" +
            "s1600m620s1600m620s540m620s1600m620s1600m620s1600m620s19980";

    @Test
    public void amcorSignalMatchesReference() {
        int[] state = {0x01, 0x41, 0x36, 0x00, 0x00, 0x30, 0x00, 0x12};
        assertEquals(AMCOR_REF, IrProtocols.amcorTimings(state).toDebugString());
    }

    @Test
    public void amcorStateCoolAuto24() {
        int[] expected = {0x01, 0x41, 0x30, 0x00, 0x00, 0x30, 0x00, 0x0C};
        assertArrayEquals(expected, IrProtocols.amcorState(
                true, IrProtocols.MODE_COOL, IrProtocols.FAN_AUTO, 24));
    }

    @Test
    public void amcorChecksums() {
        assertEquals(0x17, IrProtocols.amcorChecksum(new int[]{0x01, 0x11, 0x3E, 0, 0, 0x30, 0, 0}));
        assertEquals(0x10, IrProtocols.amcorChecksum(new int[]{0x01, 0x22, 0x26, 0, 0, 0x30, 0, 0}));
        assertEquals(0x18, IrProtocols.amcorChecksum(new int[]{0x01, 0x41, 0x24, 0, 0, 0xC0, 0, 0}));
    }

    @Test
    public void amcorOffAndFanMode() {
        int[] off = IrProtocols.amcorState(false, IrProtocols.MODE_COOL, IrProtocols.FAN_AUTO, 18);
        assertEquals(0xC0, off[5]);
        int[] fan = IrProtocols.amcorState(true, IrProtocols.MODE_FAN, IrProtocols.FAN_LOW, 24);
        assertEquals(0xC0, fan[6]);
        assertEquals(0x13, fan[1]);
    }

    @Test
    public void coolixSignalMatchesReference() {
        assertEquals(COOLIX_ZERO_REF, IrProtocols.coolixTimings(0).toDebugString());
    }

    @Test
    public void coolixStates() {
        assertEquals(0xB2BF40, IrProtocols.coolixState(
                true, IrProtocols.MODE_COOL, IrProtocols.FAN_AUTO, 24));
        assertEquals(0xB21FC8, IrProtocols.coolixState(
                true, IrProtocols.MODE_AUTO, IrProtocols.FAN_AUTO, 25));
        assertEquals(0xB27BE0, IrProtocols.coolixState(
                false, IrProtocols.MODE_COOL, IrProtocols.FAN_AUTO, 24));
    }

    @Test
    public void greeSignalMatchesReference() {
        int[] state = {0x12, 0x34, 0x56, 0x78, 0x90, 0xAB, 0xCD, 0xEF};
        assertEquals(GREE_REF, IrProtocols.greeTimings(state).toDebugString());
    }

    @Test
    public void greeChecksum() {
        // Known good state from IRremoteESP8266 (power on, cool, 26C).
        int[] s = IrProtocols.greeState(true, IrProtocols.MODE_COOL, IrProtocols.FAN_AUTO, 26);
        assertEquals(0x09, s[0]);
        assertEquals(0x0A, s[1]);
        assertEquals(0x60, s[2]);
        assertEquals(0x50, s[3]);
    }

    @Test
    public void patternEndsOnMarkAndFitsTwoSeconds() {
        for (int p = 0; p < 3; p++) {
            int[] pat = IrProtocols.build(p, true, IrProtocols.MODE_COOL, IrProtocols.FAN_AUTO, 24)
                    .toPattern();
            assertEquals(1, pat.length % 2);
            long total = 0;
            for (int v : pat) total += v;
            org.junit.Assert.assertTrue(total < 2_000_000);
        }
    }
}
