require "./player.rb"
require "./game.rb"

class GameManager

  attr_reader :current_player, :game, :last_move

  def initialize players, num_dice = 13
    @players = Hash[players.map{|v| [v[:id], v[:player]]}]
    puts @players
    @current_player = @players[@players.keys.first]
    puts @current_player
    @game = Game.new num_dice
    @round = 0
    @last_move = []
  end

  def perform_move player_id, move
    if player_id != @current_player.id && move[0] != :next
      return 
    else 
      if move[0] == :pass
        @current_player.add_points @game.current_turn_score
        @game.perform_move move
        next_player
      else
        @game.perform_move move
      end
      @last_move = move
    end
  end

  def valid_moves player_id
    if player_id != @current_player.id
      return [[:next, nil]]
    else 
      return @game.valid_moves
    end
  end

  def overall_score
    @players.map{|k,v| [k, v.score]}
  end

  def state player_id
    {
      player:        current_player.id,
      free:          game.free_dice.map(&:result).sort, 
      locked:        game.locked_dice.map(&:result).sort, 
      valid_moves:   valid_moves(player_id),
      score:         game.current_turn_score,
      last_move:     last_move,
      overall_score: overall_score
    }
  end

  private

  def next_player
    @round += 1
    npid = @players.keys[ (@round) % (@players.length) ]
    @current_player = @players[npid]
  end
end

# gm = GameManager.new([1,2])
# puts gm.valid_moves 1
# puts gm.valid_moves 2
# gm.perform_move 1, [:roll, nil]
# gm.perform_move 1, [:pass, nil]
# puts gm.current_player.id
# gm.perform_move 2, [:roll, nil]
# gm.perform_move 2, [:pass, nil]
# puts gm.current_player.id