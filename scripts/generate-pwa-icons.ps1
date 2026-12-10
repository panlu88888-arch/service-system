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
  $bg = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.RectangleF]::new(-1,-1,514,514),[Drawing.Color]::FromArgb(255,47,122,250),[Drawing.Color]::FromArgb(255,23,57,179),[single]55)
  $g.FillPath($bg,$shape)
  $g.SetClip($shape)
  $highlight = [Drawing.Drawing2D.GraphicsPath]::new()
  $highlight.AddLines([Drawing.Point[]]@([Drawing.Point]::new(-1,-1),[Drawing.Point]::new(513,-1),[Drawing.Point]::new(513,240)))
  $highlight.AddBezier(513,240,380,298,130,298,-1,222)
  $highlight.CloseFigure()
  $glow = [Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Point]::new(0,0),[Drawing.Point]::new(0,287),[Drawing.Color]::FromArgb(63,255,255,255),[Drawing.Color]::FromArgb(0,255,255,255))
  $g.FillPath($glow,$highlight)
  $scale = if ($maskable) { 0.84 } else { 1.0 }
  $font = [Drawing.Font]::new('Microsoft YaHei',(142*$scale),[Drawing.FontStyle]::Bold,[Drawing.GraphicsUnit]::Pixel)
  $fmt = [Drawing.StringFormat]::new()
  $fmt.Alignment = [Drawing.StringAlignment]::Center
  $fmt.LineAlignment = [Drawing.StringAlignment]::Center
  $row = 151 * $scale
  $g.DrawString('视感',$font,[Drawing.Brushes]::White,[Drawing.RectangleF]::new(0,256-$row,512,$row),$fmt)
  $g.DrawString('客服',$font,[Drawing.Brushes]::White,[Drawing.RectangleF]::new(0,256,512,$row),$fmt)
  $bmp.Save((Join-Path $dest "$name.png"),[Drawing.Imaging.ImageFormat]::Png)
  $fmt.Dispose(); $font.Dispose(); $glow.Dispose(); $highlight.Dispose(); $bg.Dispose(); $shape.Dispose(); $g.Dispose(); $bmp.Dispose()
}
