# windows file generator
ocra --gemfile Gemfile --gem-scripts=*.rb webservice.rb public/**/*.*
mkdir dist 2>nul
move /Y webservice.exe dist\MartianDice.exe