# send_key.ps1
#
# Sends a system-wide key press using the Windows keybd_event API.
# This is different from SendKeys - it injects a real hardware-level
# input event, which is what global hotkey listeners (like LiveSplit's)
# actually watch for, regardless of which window has focus.
#
# Usage:
#   powershell -ExecutionPolicy Bypass -File send_key.ps1 -Key "F1"
#
# Supported key names: A-Z, 0-9, F1-F12, SPACE, ENTER, TAB, ESCAPE,
# NUMPAD0-NUMPAD9

param(
    [Parameter(Mandatory = $true)]
    [string]$Key
)

Add-Type @"
using System;
using System.Runtime.InteropServices;

public class KeySender {
    [DllImport("user32.dll", SetLastError = true)]
    public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    private const uint KEYEVENTF_KEYUP = 0x0002;

    public static void PressKey(byte vk) {
        keybd_event(vk, 0, 0, UIntPtr.Zero);               // key down
        System.Threading.Thread.Sleep(30);
        keybd_event(vk, 0, KEYEVENTF_KEYUP, UIntPtr.Zero); // key up
    }
}
"@

$vkMap = @{
    "SPACE"   = 0x20; "ENTER" = 0x0D; "TAB" = 0x09; "ESCAPE" = 0x1B;
    "F1" = 0x70; "F2" = 0x71; "F3" = 0x72; "F4" = 0x73; "F5" = 0x74; "F6" = 0x75;
    "F7" = 0x76; "F8" = 0x77; "F9" = 0x78; "F10" = 0x79; "F11" = 0x7A; "F12" = 0x7B;
    "NUMPAD0" = 0x60; "NUMPAD1" = 0x61; "NUMPAD2" = 0x62; "NUMPAD3" = 0x63; "NUMPAD4" = 0x64;
    "NUMPAD5" = 0x65; "NUMPAD6" = 0x66; "NUMPAD7" = 0x67; "NUMPAD8" = 0x68; "NUMPAD9" = 0x69;
}

$normalized = $Key.Trim().ToUpper()

if ($vkMap.ContainsKey($normalized)) {
    $vk = $vkMap[$normalized]
}
elseif ($normalized.Length -eq 1 -and $normalized -match "^[A-Z0-9]$") {
    # Virtual-key codes for A-Z and 0-9 line up exactly with their ASCII codes
    $vk = [byte][char]$normalized
}
else {
    Write-Error "Unrecognized key: '$Key'. Use A-Z, 0-9, F1-F12, SPACE, ENTER, TAB, ESCAPE, or NUMPAD0-NUMPAD9."
    exit 1
}

[KeySender]::PressKey([byte]$vk)
Write-Output "Sent key: $Key"
