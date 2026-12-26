package luoyinfu.deepseek.repository;

import java.util.List;

public interface ChatHistoryRepository {


    public void save(String type,String conversationId);

    public List<String> getIdsByType(String type);
}
