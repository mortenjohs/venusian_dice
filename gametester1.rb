require "./Game.rb"
require "./player.rb"
require "pp"

g = Game.new

scores = Hash.new {|h,k| h[k]=[]}

# 12.times do |n|
#   puts n+1
#   10.times { scores[2**(n+1)] << g.calculate_valid_moves_scores(2**(n+1)) }
# end

# reorganized = []
# scores.each do |k, v|
#   v.each {|e| e.each {|move, score| reorganized << [k, score]; puts "#{reorganized.last[0]},#{reorganized.last[1]}" }}
# end

victories = Hash.new { |hash, key| hash[key] = [] }

11.times do |n|
  
  width = 2**(n+1)

  20.times do 

    players = [
      {name: "Random", player: Player.new, moves: :random_move},
      {name: "MC", player: Player.new, moves: :mc_move}
    ]

    while players.inject(true) {|result, player| result && player[:player].score < 25}
      players.each do |player| 
        game = Game.new
        move = [:roll, nil]
        until move[0] == :pass
          game.perform_move move, false
          if player[:moves] == :mc_move
            move = game.calculate_best_move width
          else
            move = game.random_move
          end
        end
        player[:player].add_points game.current_turn_score
      end
    end

    players.each do |player|
      puts "#{player[:name]}: #{player[:player].score}"
    end
    result = players.sort_by {|player| -player[:player].score}
    if result[0][:player].score == result[1][:player].score
      victories[width] << "Draw"
    else
      victories[width] << result.first[:name]
    end
  end

  victories[width] = Hash[victories[width].group_by{|e| e}.map{|k,v| [k, v.length]}]
  puts victories[width]

end

puts victories