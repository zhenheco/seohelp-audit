# Runs one command in this console with nothing redirected, then saves what the screen shows.
# windows-check.mjs starts this in a new console. Keep it ASCII: Windows PowerShell 5.1 reads
# a file without a byte order mark in the system code page.
param([string]$Folder, [string]$Shell, [string]$Command, [string]$Out)
$ErrorActionPreference = 'Stop'
try {
  # GetBufferContents marks the second half of a wide character only under East Asian code
  # pages, so read the cells directly: their flags are the same under every code page.
  # Without -IgnoreWarnings, 5.1 treats a compiler warning as an error.
  Add-Type -IgnoreWarnings -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;
public static class Screen {
  [StructLayout(LayoutKind.Sequential)] struct Cell { public ushort Text; public ushort Flags; }
  [StructLayout(LayoutKind.Sequential)] struct Area { public short Left, Top, Right, Bottom; }
  [DllImport("kernel32.dll")] static extern IntPtr GetStdHandle(int id);
  [DllImport("kernel32.dll")] public static extern uint GetConsoleOutputCP();
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool ReadConsoleOutputW(IntPtr screen, [Out] Cell[] cells, uint size, uint start, ref Area area);
  public static string Read(int width, int rows) {
    var text = new StringBuilder();
    for (int row = 0; row < rows; row++) {
      var cells = new Cell[width];
      var area = new Area { Left = 0, Top = (short)row, Right = (short)(width - 1), Bottom = (short)row };
      // The size is a COORD passed by value: width in the low half, height 1 in the high half.
      if (!ReadConsoleOutputW(GetStdHandle(-11), cells, (uint)width | 0x10000, 0, ref area))
        throw new Win32Exception();
      var line = new StringBuilder();
      foreach (var cell in cells) {
        bool secondHalf = (cell.Flags & 0x200) != 0;
        if (!secondHalf && cell.Text != 0) line.Append((char)cell.Text);
      }
      text.Append(line.ToString().TrimEnd()).Append('\n');
    }
    return text.ToString();
  }
}
'@
  $size = $Host.UI.RawUI.BufferSize
  $size.Height = 3000
  $Host.UI.RawUI.BufferSize = $size
  Set-Location -LiteralPath $Folder
  if ($Shell -eq 'cmd') { & cmd.exe /d /s /c $Command }
  else { & powershell.exe -NoProfile -Command $Command }
  $code = $LASTEXITCODE
  $rows = $Host.UI.RawUI.CursorPosition.Y + 1
  $result = "codepage=$([Screen]::GetConsoleOutputCP()) exit=$code`n" + [Screen]::Read($size.Width, $rows)
} catch {
  $result = "helper failed: $_"
}
# Without an encoding argument this writes UTF-8.
[IO.File]::WriteAllText($Out, $result)
