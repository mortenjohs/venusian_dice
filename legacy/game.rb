require "./dice.rb"

class Game  
  attr_accessor :locked_dice, :free_dice, :state
  def initialize number_of_dice = 13
    @state = :can_roll
    @dice = []
    number_of_dice.times { @dice << Dice.new }
    ready_next_player
  end
  def ready_next_player
    clear_dice
    @state = :can_roll
  end
  def clear_dice
    @dice.each {|dice| dice.reset}
    @locked_dice = []
    @free_dice = @dice.map{|d| d}
  end
  def roll print = true
    if @state == :can_roll && @free_dice.length>0
      @free_dice.each { |dice| dice.reset; dice.roll }
      lock_dice :tanks
      @state = :keep
    else
      puts "Invalid move: roll" if print
      return false
    end
    print_situation if print
    return true
  end
  def count dice
    Hash[ dice.group_by{ |e| e.result }.map{ |k,v| [k, v.length] } ]
  end
  def keep type, print = true
    free_counts = count @free_dice
    locked_counts = count @locked_dice
    type = Dice::SHORTHANDS[type] || type
    if @state == :keep && !free_counts[type].nil? && (locked_counts[type].nil? || type == :deathray || type == :tanks)
      lock_dice type
      @state = :can_roll
    else 
      puts "Invalid move during #{@state}: keep "+type.to_s unless type == :tanks || !print
      return false
    end
    print_situation unless type == :tanks || !print
    return true
  end
  def current_turn_score
    score  = 0
    ## count the dice
    counts = count @locked_dice
    ## game over?
    unless (counts[:tanks] || 0 ) > (counts[:deathray] || 0)
      Dice::LIVESTOCK.each { |stock| score += counts[stock] || 0 }
      score += 3 if Dice::LIVESTOCK.inject(true) {|result, stock| result && !counts[stock].nil?}
    end
    score
  end
  def pass print = true
    @state = :passed
    if print
      print_situation 
      puts "Next player, please."
    end
    ready_next_player
  end
  def print_situation
    puts "Dice kept:       " + count(@locked_dice).to_s unless @locked_dice.length == 0
    puts "Dice kept score: " + current_turn_score.to_s unless @locked_dice.length == 0
    puts "Dice rolled:     " + count(@free_dice).to_s unless @state == :passed
    puts "State:           " + @state.to_s.capitalize.gsub("_", " ")
  end
  def valid_moves
    moves = []
    moves << [:pass, nil] unless @locked_dice.length == 0
    if @state == :can_roll && @free_dice.length > 0
      moves << [:roll, nil]
    elsif @state == :keep
      free_counts = count @free_dice
      locked_counts = count @locked_dice
      free_counts.each do |type, v| 
        if type == :deathray
          moves << [:keep, type]
        elsif Dice::LIVESTOCK.include?(type) && locked_counts[type].nil?
          moves << [:keep, type]
        end  
      end
    end
    moves
  end
  def perform_move move, print = true
    if valid_moves.include? move
      case move[0]
      when :pass then pass print
      when :roll then roll print
      when :keep then keep move[1], print
      end
    else
      puts "Invalid move during #{@state}: " + move.join(" ") 
    end
  end
  def set_dice locked_faces, free_faces
    # faces is an array of :faces
    clear_dice
    locked_faces.each do |face| 
      d = @free_dice.shift
      d.set face
      @locked_dice << d
    end
    free_faces.each do |face| 
      d = @free_dice.shift
      d.set face
      @free_dice << d
    end
  end
  def copy_game_state
    tempGame = Game.new
    tempGame.set_dice @locked_dice.map(&:result), @free_dice.map(&:result)
    tempGame.state = @state
    tempGame
  end
  def calculate_valid_moves_scores depth = 1000
    moves = {}
    simulations = 0
    valid_moves.each do |move|
      if move[0] == :pass
        moves[move] = current_turn_score.to_f
      else
        scores = []
        depth.times do 
          tempGame = copy_game_state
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
    if moves.length > 1 && current_turn_score == 0 && @free_dice.length > 0
      moves.delete_if {|move| move[0] == :pass}
    end
    puts "Simulations: #{simulations}"
    Hash[moves.sort_by{|k,v| -v}]
  end
  def calculate_best_move depth = 1000
    calculate_valid_moves_scores(depth).first[0]
  end
  def random_move
    moves = valid_moves
    if moves.length > 1 && current_turn_score == 0 && @free_dice.length > 0
      moves.delete_if {|move| move[0] == :pass}
    end
    moves.sample
  end
  private
  def lock_dice type
    @locked_dice += @free_dice.find_all {|d| d.result == type }
    @free_dice.delete_if {|d| d.result == type }
  end
end

# game = Game.new
# game.roll
# puts game.calculate_valid_moves_scores 1000

# scores = []
# until scores.length == 100
#   moves = game.valid_moves
#   move = moves.sample
#   puts move
#   scores << game.current_turn_score if move[0] == :pass
#   game.perform_move move
# end
# puts scores.join(", ")