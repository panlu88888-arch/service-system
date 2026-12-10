# Generates the Windows multi-size ICO and the app's 256 px PNG, using a Windows CJK font.
Add-Type -AssemblyName System.Drawing
$enc = [Text.UTF8Encoding]::new($false)
$sizes = @(16,24,32,48,64,128,256)
$pngs = @()
foreach ($size in $sizes) {
  $bmp = [Drawing.Bitmap]::new($size, $size, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.ScaleTransform($size / 256.0, $size / 256.0)
  $path = [Drawing.Drawing2D.GraphicsPath]::new()
  $edge = 7; $diameter = 94; $far = 256 - $edge - $diameter
  $path.AddArc($edge,$edge,$diameter,$diameter,180,90)
  $path.AddArc($far,$edge,$diameter,$diameter,270,90)
  $path.AddArc($far,$far,$diameter,$diameter,0,90)
  $path.AddArc($edge,$far,$diameter,$diameter,90,90)
  $path.CloseFigure()
  $brush = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Point]::new(15,0),[Drawing.Point]::new(233,256),[Drawing.Color]::FromArgb(255,47,114,245),[Drawing.Color]::FromArgb(255,19,59,184))
  $g.FillPath($brush,$path)
  $font = [Drawing.Font]::new('Microsoft YaHei',74,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
  $format = [Drawing.StringFormat]::new()
  $format.Alignment = [Drawing.StringAlignment]::Center
  $format.LineAlignment = [Drawing.StringAlignment]::Center
  $g.DrawString('视感',$font,[Drawing.Brushes]::White,[Drawing.RectangleF]::new(0,52,256,74),$format)
  $g.DrawString('客服',$font,[Drawing.Brushes]::White,[Drawing.RectangleF]::new(0,132,256,74),$format)
  $stream = [IO.MemoryStream]::new()
  $bmp.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
  $pngs += ,$stream.ToArray()
  $stream.Dispose(); $format.Dispose(); $font.Dispose(); $brush.Dispose(); $path.Dispose(); $g.Dispose(); $bmp.Dispose()
}
[IO.File]::WriteAllBytes((Join-Path $PSScriptRoot 'app-icon.png'),$pngs[-1])
$stream = [IO.File]::Create((Join-Path $PSScriptRoot 'app-icon.ico'))
$writer = [IO.BinaryWriter]::new($stream)
try {
  $writer.Write([uint16]0); $writer.Write([uint16]1); $writer.Write([uint16]$sizes.Length)
  $offset = 6 + 16 * $sizes.Length
  for ($i=0; $i -lt $sizes.Length; $i++) {
    $dim = [byte]($sizes[$i] % 256)
    $writer.Write($dim); $writer.Write($dim); $writer.Write([uint16]0)
    $writer.Write([uint16]1); $writer.Write([uint16]32)
    $writer.Write([uint32]$pngs[$i].Length); $writer.Write([uint32]$offset)
    $offset += $pngs[$i].Length
  }
  foreach ($png in $pngs) { $writer.Write([byte[]]$png) }
} finally { $writer.Dispose() }
