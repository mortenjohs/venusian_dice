class Player
  attr_reader :score, :id, :ai
  def initialize(id, ai = nil)
    @id    = id
    @score = 0
    @ai    = ai
  end
  def add_points points 
    @score += points
  end
end