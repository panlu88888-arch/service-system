# Run on Windows after replacing the approved 512px artwork.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$dest = Join-Path $PSScriptRoot '../public/app-icons'
$master = [Drawing.Bitmap]::new((Join-Path $dest 'kefu-512.png'))
try {
  if ($master.Width -ne 512 -or $master.Height -ne 512) {
    throw 'The approved desktop icon must be 512 x 512 pixels.'
  }

  foreach ($name in @('kefu-180', 'kefu-192', 'kefu-maskable-512')) {
    $size = [int]($name.Split('-')[-1])
    $bitmap = [Drawing.Bitmap]::new($size, $size, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    try {
      if ($name.Contains('maskable')) {
        $graphics.Clear([Drawing.Color]::White)
        $graphics.DrawImageUnscaled($master, 0, 0)
      } else {
        $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::Half
        $graphics.DrawImage($master, [Drawing.Rectangle]::new(0, 0, $size, $size))
      }
      $bitmap.Save((Join-Path $dest "$name.png"), [Drawing.Imaging.ImageFormat]::Png)
    } finally {
      $graphics.Dispose()
      $bitmap.Dispose()
    }
  }
} finally {
  $master.Dispose()
}
