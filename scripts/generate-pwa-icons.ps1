# Run on Windows with Noto Sans SC Medium installed. Commit the generated PNGs.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$dest = Join-Path $PSScriptRoot '../public/app-icons'
foreach ($name in @('kefu-180', 'kefu-192', 'kefu-512', 'kefu-maskable-512')) {
  $size = [int]($name.Split('-')[-1])
  $maskable = $name.Contains('maskable')
  $bmp = [Drawing.Bitmap]::new($size, $size, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $g.ScaleTransform($size / 512.0, $size / 512.0)
  if ($maskable) {
    $g.Clear([Drawing.Color]::White)
  } else {
    $shape = [Drawing.Drawing2D.GraphicsPath]::new()
    $shape.AddArc(0,0,230,230,180,90)
    $shape.AddArc(282,0,230,230,270,90)
    $shape.AddArc(282,282,230,230,0,90)
    $shape.AddArc(0,282,230,230,90,90)
    $shape.CloseFigure()
    $g.FillPath([Drawing.Brushes]::White, $shape)
    $shape.Dispose()
  }
  if ($maskable) {
    $g.TranslateTransform(256,256)
    $g.ScaleTransform(0.82,0.82)
    $g.TranslateTransform(-256,-256)
  }
  $ink = [Drawing.Drawing2D.LinearGradientBrush]::new(
    [Drawing.PointF]::new(117, 0), [Drawing.PointF]::new(395, 0),
    [Drawing.Color]::Orange, [Drawing.Color]::DeepSkyBlue
  )
  $ink.WrapMode = [Drawing.Drawing2D.WrapMode]::TileFlipX
  $brand = [Drawing.Drawing2D.ColorBlend]::new(6)
  $brand.Positions = [single[]]@(0.0, 0.24, 0.44, 0.59, 0.78, 1.0)
  $brand.Colors = [Drawing.Color[]]@(
    [Drawing.ColorTranslator]::FromHtml('#D47B24'),
    [Drawing.ColorTranslator]::FromHtml('#C66432'),
    [Drawing.ColorTranslator]::FromHtml('#B1476D'),
    [Drawing.ColorTranslator]::FromHtml('#6651A1'),
    [Drawing.ColorTranslator]::FromHtml('#2879AD'),
    [Drawing.ColorTranslator]::FromHtml('#116898')
  )
  $ink.InterpolationColors = $brand
  $fontSize = 146
  $font = [Drawing.Font]::new('Noto Sans SC Medium',$fontSize,[Drawing.FontStyle]::Regular,[Drawing.GraphicsUnit]::Pixel)
  $format = [Drawing.StringFormat]::new()
  $format.Alignment = [Drawing.StringAlignment]::Center
  $format.LineAlignment = [Drawing.StringAlignment]::Center
  $g.DrawString('客服',$font,$ink,[Drawing.RectangleF]::new(0,(250-($fontSize+12)/2),512,($fontSize+12)),$format)
  $bmp.Save((Join-Path $dest "$name.png"),[Drawing.Imaging.ImageFormat]::Png)
  $format.Dispose(); $font.Dispose(); $ink.Dispose(); $g.Dispose(); $bmp.Dispose()
}
