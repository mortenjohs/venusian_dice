require './game.rb'

class MontyPlayer
  def initialize(depth = 1024)
    @depth = depth
  end
  def next_move game
    calculate_valid_moves_scores(game).first[0]
  end
  private
  def calculate_best_move game
    calculate_valid_moves_scores(game).first[0]
  end
  def calculate_valid_moves_scores game
    moves = {}
    simulations = 0
    game.valid_moves.each do |move|
      if move[0] == :pass
        moves[move] = game.current_turn_score.to_f
      else
        scores = []
        @depth.times do 
          tempGame = game.copy_game_state
          tempGame.perform_move move, false          
          vm = tempGame.valid_moves
          until vm.length == 1 && vm[0][0] == :pass
            m  = vm.sample
            tempGame.perform_move m, false
            vm = tempGame.valid_moves
            simulations += 1
          end
          scores << tempGame.current_turn_score.to_f
        end
        moves[move] = scores.inject(&:+)/scores.length.to_f
      end
    end
    if moves.length > 1 && game.current_turn_score == 0 && game.free_dice.length > 0
      moves.delete_if {|move| move[0] == :pass}
    end
    puts "Simulations: #{simulations}"
    Hash[moves.sort_by{|k,v| -v}]
  end
end