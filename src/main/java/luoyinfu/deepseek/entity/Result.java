package luoyinfu.deepseek.entity;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class Result {
    private Integer code;
    private String msg;

   public static Result success(){

        return new Result(1,"success");
   }

   public static Result error(String msg){
        return new Result(0,msg);
   }

}
