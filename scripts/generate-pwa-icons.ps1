# Run on Windows with Microsoft YaHei installed. Commit the generated PNGs.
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
  $shape = [Drawing.Drawing2D.GraphicsPath]::new()
  if ($maskable) { $shape.AddRectangle([Drawing.RectangleF]::new(0,0,512,512)) }
  else {
    $shape.AddArc(0,0,230,230,180,90)
    $shape.AddArc(282,0,230,230,270,90)
    $shape.AddArc(282,282,230,230,0,90)
    $shape.AddArc(0,282,230,230,90,90)
    $shape.CloseFigure()
  }
  $g.FillPath([Drawing.Brushes]::White, $shape)
  $fontSize = if ($maskable) { 76 } else { 100 }
  $textWidth = 4 * $fontSize
  $textLeft = (512 - $textWidth) / 2
  $ink = [Drawing.Drawing2D.LinearGradientBrush]::new(
    [Drawing.PointF]::new($textLeft, 0), [Drawing.PointF]::new(($textLeft + $textWidth), 0),
    [Drawing.Color]::Orange, [Drawing.Color]::DeepSkyBlue
  )
  $ink.WrapMode = [Drawing.Drawing2D.WrapMode]::TileFlipX
  $brand = [Drawing.Drawing2D.ColorBlend]::new(6)
  $brand.Positions = [single[]]@(0.0, 0.17, 0.38, 0.60, 0.84, 1.0)
  $brand.Colors = [Drawing.Color[]]@(
    [Drawing.ColorTranslator]::FromHtml('#FFB13C'),
    [Drawing.ColorTranslator]::FromHtml('#FF9A42'),
    [Drawing.ColorTranslator]::FromHtml('#FB4F86'),
    [Drawing.ColorTranslator]::FromHtml('#C653E7'),
    [Drawing.ColorTranslator]::FromHtml('#4DABF6'),
    [Drawing.ColorTranslator]::FromHtml('#3FBAF5')
  )
  $ink.InterpolationColors = $brand
  $font = [Drawing.Font]::new('Microsoft YaHei',$fontSize,[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
  $format = [Drawing.StringFormat]::new()
  $format.Alignment = [Drawing.StringAlignment]::Center
  $format.LineAlignment = [Drawing.StringAlignment]::Center
  $g.DrawString('视感客服',$font,$ink,[Drawing.RectangleF]::new(0,(256-($fontSize+12)/2),512,($fontSize+12)),$format)
  $bmp.Save((Join-Path $dest "$name.png"),[Drawing.Imaging.ImageFormat]::Png)
  $format.Dispose(); $font.Dispose(); $ink.Dispose(); $shape.Dispose(); $g.Dispose(); $bmp.Dispose()
}
