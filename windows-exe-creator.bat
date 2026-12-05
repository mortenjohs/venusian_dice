# windows file generator
ocra --gemfile Gemfile --gem-scripts=*.rb webservice.rb public/**/*.*
mv webservice.exe MartianDice.exe