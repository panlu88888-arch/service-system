# Run on Windows with Microsoft YaHei installed. Commit the generated PNGs.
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
  $ink = [Drawing.Drawing2D.LinearGradientBrush]::new(
    [Drawing.PointF]::new(104, 375), [Drawing.PointF]::new(410, 137),
    [Drawing.Color]::Orange, [Drawing.Color]::DeepSkyBlue
  )
  $brand = [Drawing.Drawing2D.ColorBlend]::new(5)
  $brand.Positions = [single[]]@(0.0, 0.25, 0.43, 0.60, 1.0)
  $brand.Colors = [Drawing.Color[]]@(
    [Drawing.ColorTranslator]::FromHtml('#FFB13C'),
    [Drawing.ColorTranslator]::FromHtml('#FF6C73'),
    [Drawing.ColorTranslator]::FromHtml('#F13F99'),
    [Drawing.ColorTranslator]::FromHtml('#BC50E8'),
    [Drawing.ColorTranslator]::FromHtml('#3FBAF5')
  )
  $ink.InterpolationColors = $brand
  $scale = if ($maskable) { 0.84 } else { 1.0 }
  $font = [Drawing.Font]::new('Microsoft YaHei',(142*$scale),[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
  $fmt = [Drawing.StringFormat]::new()
  $fmt.Alignment = [Drawing.StringAlignment]::Center
  $fmt.LineAlignment = [Drawing.StringAlignment]::Center
  $row = 151 * $scale
  $g.DrawString('视感',$font,$ink,[Drawing.RectangleF]::new(0,256-$row,512,$row),$fmt)
  $g.DrawString('客服',$font,$ink,[Drawing.RectangleF]::new(0,256,512,$row),$fmt)
  $bmp.Save((Join-Path $dest "$name.png"),[Drawing.Imaging.ImageFormat]::Png)
  $fmt.Dispose(); $font.Dispose(); $ink.Dispose(); $shape.Dispose(); $g.Dispose(); $bmp.Dispose()
}
